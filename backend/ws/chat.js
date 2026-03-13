/**
 * WebSocket chat: attach to existing HTTP server on path /ws.
 * Persists messages to chat_messages and chat_media_assets.
 * Listens by conversation_id: only participants can join a conversation; user's conversations
 * are loaded on JOIN and stored in memory so we validate conversation_id for each join.
 */
import { WebSocketServer } from "ws";
import { v4 as uuidv4 } from "uuid";
import * as messageService from "../services/message.service.js";
import * as conversationService from "../services/conversation.service.js";

/** @type {Map<string, Set<string>>} conversation_id set per user_id (active participants only) */
const groups = new Map();
/** @type {Map<string, Set<string>>} user_id -> Set of conversation_ids (loaded when user joins) */
const userConversations = new Map();
/** @type {Map<string, { ws: import("ws").WebSocket, userId: string | null, groupId: string | null, username: string | null }>} */
const clients = new Map();

function getOrCreateGroup(groupId) {
  if (!groups.has(groupId)) groups.set(groupId, new Set());
  return groups.get(groupId);
}

function send(ws, payload) {
  if (ws?.readyState === 1) ws.send(JSON.stringify(payload));
}

function broadcastToGroup(groupId, payload, excludeClientId = null) {
  const members = groups.get(groupId);
  if (!members) return;
  for (const clientId of members) {
    const client = clients.get(clientId);
    if (!client || (excludeClientId && clientId === excludeClientId)) continue;
    send(client.ws, payload);
  }
}

function broadcastStats() {
  const stats = {
    type: "SERVER_STATS",
    totalUsers: clients.size,
    totalGroups: groups.size,
    groupSizes: Object.fromEntries([...groups.entries()].map(([gid, m]) => [gid, m.size])),
    timestamp: Date.now(),
  };
  for (const { ws } of clients.values()) send(ws, stats);
}

/**
 * @param {import("http").Server} httpServer
 */
export function attachWs(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: "/ws" });

  wss.on("connection", (ws) => {
    const clientId = uuidv4();
    console.log("[WS] Client connected:", clientId);
    clients.set(clientId, { ws, userId: null, groupId: null, username: null });

    ws.on("message", async (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return send(ws, { type: "ERROR", message: "Invalid JSON" });
      }
      const client = clients.get(clientId);
      if (!client) return;

      switch (msg.type) {
        case "JOIN": {
          const { username, groupId, userId } = msg;
          const conversationId = groupId || msg.conversationId;
          if (!username || !conversationId) {
            return send(ws, { type: "ERROR", message: "username and groupId (conversationId) required" });
          }
          const trimmedUserId = userId ? String(userId).trim() : null;

          if (trimmedUserId) {
            try {
              const conversations = await conversationService.listForUser(trimmedUserId);
              const convIds = new Set(conversations.map((c) => c.conversation_id));
              userConversations.set(trimmedUserId, convIds);
              if (!convIds.has(conversationId)) {
                return send(ws, { type: "ERROR", message: "Not a participant of this conversation" });
              }
            } catch (err) {
              return send(ws, { type: "ERROR", message: err.message || "Failed to load conversations" });
            }
          }

          if (client.groupId && client.groupId !== conversationId) {
            groups.get(client.groupId)?.delete(clientId);
            broadcastToGroup(client.groupId, {
              type: "USER_LEFT",
              userId: clientId,
              username: client.username,
              groupId: client.groupId,
              timestamp: Date.now(),
            });
          }
          client.userId = trimmedUserId;
          client.username = username;
          client.groupId = conversationId;
          const group = getOrCreateGroup(conversationId);
          group.add(clientId);
          send(ws, {
            type: "JOINED",
            clientId,
            username,
            groupId: conversationId,
            conversationId,
            memberCount: group.size,
            timestamp: Date.now(),
          });
          broadcastToGroup(conversationId, {
            type: "USER_JOINED",
            userId: clientId,
            username,
            groupId: conversationId,
            conversationId,
            memberCount: group.size,
            timestamp: Date.now(),
          }, clientId);
          broadcastStats();
          break;
        }
        case "SEND_MESSAGE": {
          if (!client.groupId) return send(ws, { type: "ERROR", message: "Join a group first" });
          const senderId = client.userId || clientId;
          const text = msg.text != null ? String(msg.text).trim() : "";
          const rawAssets = Array.isArray(msg.assets) ? msg.assets : [];
          const clientMessageId = msg.client_message_id || null;
          const replyToMessageId = msg.reply_to_message_id || null;
          const forwardedFromId = msg.forwarded_from_id || null;
          const isForwarded = Boolean(msg.is_forwarded);
          const forwardCount = Math.max(0, parseInt(msg.forward_count, 10) || 0);

          const parts = [];
          if (text) parts.push({ type: "text", content: text });
          for (const a of rawAssets) {
            if (a.type === "text" && a.content != null) parts.push({ type: "text", content: String(a.content) });
            else if (a.storage_url != null) parts.push({ type: a.type || "image", storage_url: a.storage_url, thumbnail_url: a.thumbnail_url, mime_type: a.mime_type, file_size_bytes: a.file_size_bytes, width: a.width, height: a.height });
          }
          if (parts.length === 0) {
            return send(ws, { type: "ERROR", message: "Message must have text and/or assets (file, emoji)" });
          }

          try {
            const result = await messageService.createMessage({
              conversationId: client.groupId,
              senderId,
              replyToMessageId: replyToMessageId || undefined,
              forwardedFromId: forwardedFromId || undefined,
              isForwarded,
              forwardCount,
              clientMessageId,
              assets: parts,
            });

            const firstText = result.assets.find((a) => a.type === "text");
            const payload = {
              type: "NEW_MESSAGE",
              messageId: result.messageId,
              conversationId: client.groupId,
              senderId: result.senderId,
              senderName: client.username,
              groupId: client.groupId,
              text: firstText?.content ?? text,
              timestamp: result.sentAt,
              assets: result.assets,
              replyToMessageId: result.replyToMessageId,
              forwardedFromId: result.forwardedFromId,
              isForwarded: result.isForwarded,
            };
            send(ws, { ...payload, isSelf: true });
            broadcastToGroup(client.groupId, { ...payload, isSelf: false }, clientId);
          } catch (err) {
            send(ws, { type: "ERROR", message: err.message || "Failed to send message" });
          }
          break;
        }
        case "BROADCAST_ALL_GROUPS": {
          const payload = { type: "SYSTEM_BROADCAST", messageId: uuidv4(), text: msg.text, timestamp: Date.now() };
          for (const { ws: w } of clients.values()) send(w, payload);
          break;
        }
        case "GET_GROUP_MEMBERS": {
          const memberIds = [...(groups.get(msg.groupId) || [])];
          const members = memberIds.map((id) => ({ clientId: id, username: clients.get(id)?.username }));
          send(ws, { type: "GROUP_MEMBERS", groupId: msg.groupId, members });
          break;
        }
        default:
          send(ws, { type: "ERROR", message: `Unknown type: ${msg.type}` });
      }
    });

    ws.on("close", () => {
      const client = clients.get(clientId);
      if (client?.groupId) {
        groups.get(client.groupId)?.delete(clientId);
        if (groups.get(client.groupId)?.size === 0) groups.delete(client.groupId);
        broadcastToGroup(client.groupId, {
          type: "USER_LEFT",
          userId: clientId,
          username: client.username,
          groupId: client.groupId,
          timestamp: Date.now(),
        });
      }
      clients.delete(clientId);
      broadcastStats();
      console.log("[WS] Client disconnected:", clientId);
    });

    ws.on("error", (err) => console.error("[WS] Error", clientId, err.message));
  });

  return wss;
}
