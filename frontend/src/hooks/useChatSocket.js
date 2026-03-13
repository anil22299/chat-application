import { useState, useEffect, useRef, useCallback } from "react";
import { WS_URL, MAX_MESSAGES_PER_GROUP } from "@/constants/groups";
import { api } from "@/lib/api";

  /**
   * WebSocket chat hook: connection, join, send message, and server state.
   * When a conversation is selected, loads previous messages from the API so history is visible.
   */
export function useChatSocket(username, userId, connected, setConnected) {
  const [wsReady, setWsReady] = useState(false);
  const [activeGroup, setActiveGroup] = useState(null);
  const [groupMessages, setGroupMessages] = useState({});
  const [groupMembers, setGroupMembers] = useState({});
  const [totalOnline, setTotalOnline] = useState(0);
  const [msgPerSec, setMsgPerSec] = useState(0);
  const [error, setError] = useState(null);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [lastReadMessageIdByGroup, setLastReadMessageIdByGroup] = useState({});

  const wsRef = useRef(null);
  const msgCountRef = useRef(0);
  const usernameRef = useRef("");

  /** Normalize API message to same shape as WS NEW_MESSAGE; include full details (assets, reply_to) for UI */
  const normalizeMessage = useCallback((m, conversationId, currentUserId) => {
    const firstText = (m.assets || []).find((a) => a.type === "text");
    return {
      messageId: m.message_id,
      groupId: conversationId,
      conversationId,
      senderId: m.sender_id,
      senderName: null,
      text: firstText?.content ?? "",
      timestamp: m.sent_at,
      isSelf: m.sender_id === currentUserId,
      reply_to_message_id: m.reply_to_message_id,
      assets: m.assets || [],
      type: m.type,
    };
  }, []);

  const handleNewMessage = useCallback((event, currentUserId) => {
    if (event.type !== "NEW_MESSAGE") return;
    msgCountRef.current++;
    const conversationId = event.conversationId || event.groupId;
    if (!conversationId) return;
    setGroupMessages((prev) => {
      const list = prev[conversationId] || [];
      const exists = list.some((msg) => msg.messageId === event.messageId);
      if (exists) return prev;
      const normalized = {
        messageId: event.messageId,
        groupId: conversationId,
        conversationId,
        senderId: event.senderId,
        senderName: event.senderName,
        text: event.text ?? "",
        timestamp: event.timestamp,
        isSelf: event.isSelf ?? (event.senderId === currentUserId),
      };
      const next = [...list, normalized].slice(-MAX_MESSAGES_PER_GROUP);
      return { ...prev, [conversationId]: next };
    });
  }, []);

  const sendJoin = useCallback((ws, name, uid, groupId) => {
    if (!groupId) return;
    if (ws?.readyState === 1) {
      ws.send(JSON.stringify({ type: "JOIN", username: name, userId: uid || undefined, groupId }));
    }
  }, []);

  /** Load previous messages from API when user selects a conversation */
  useEffect(() => {
    if (!connected || !activeGroup || !userId?.trim()) return;
    let cancelled = false;
    setMessagesLoading(true);
    api
      .getConversationMessages(activeGroup, userId, { limit: 50 })
      .then((res) => {
        if (cancelled) return;
        const raw = res?.data?.messages || [];
        const lastReadMessageId = res?.data?.last_read_message_id ?? null;
        setLastReadMessageIdByGroup((prev) => ({ ...prev, [activeGroup]: lastReadMessageId }));
        const normalized = raw.map((m) => normalizeMessage(m, activeGroup, userId));
        setGroupMessages((prev) => ({
          ...prev,
          [activeGroup]: normalized,
        }));
      })
      .catch(() => {
        if (!cancelled) {
          setGroupMessages((prev) => ({ ...prev, [activeGroup]: prev[activeGroup] || [] }));
        }
      })
      .finally(() => {
        if (!cancelled) setMessagesLoading(false);
      });
    return () => { cancelled = true; };
  }, [connected, activeGroup, userId, normalizeMessage]);

  useEffect(() => {
    if (!connected || !username?.trim()) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;
    usernameRef.current = username;
    setWsReady(false);
    setError(null);

    ws.onopen = () => {
      setWsReady(true);
      if (activeGroup) {
        sendJoin(ws, username, userId, activeGroup);
      }
    };

    ws.onmessage = (ev) => {
      let data;
      try {
        data = JSON.parse(ev.data);
      } catch {
        return;
      }
      switch (data.type) {
        case "NEW_MESSAGE":
          handleNewMessage(data, userId);
          break;
        case "SERVER_STATS":
          setTotalOnline(data.totalUsers ?? 0);
          setGroupMembers((prev) => ({ ...prev, ...(data.groupSizes || {}) }));
          break;
        case "JOINED":
          setGroupMembers((prev) => ({ ...prev, [data.groupId]: data.memberCount ?? prev[data.groupId] }));
          break;
        case "USER_JOINED":
        case "USER_LEFT":
          if (data.groupId) {
            setGroupMembers((prev) => ({ ...prev, [data.groupId]: data.memberCount ?? prev[data.groupId] }));
          }
          break;
        case "ERROR":
          setError(data.message || "Server error");
          break;
        default:
          break;
      }
    };

    ws.onclose = () => {
      setWsReady(false);
      setError((prev) => prev || "WebSocket connection closed.");
    };

    ws.onerror = () => {
      setWsReady(false);
      setError("WebSocket connection failed. Is the server running?");
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [connected, username, userId, handleNewMessage, sendJoin, activeGroup]);

  useEffect(() => {
    if (connected && wsReady && usernameRef.current) {
      sendJoin(wsRef.current, usernameRef.current, userId, activeGroup);
    }
  }, [activeGroup, connected, wsReady, sendJoin, userId]);

  useEffect(() => {
    if (!connected) return;
    const interval = setInterval(() => {
      setMsgPerSec(msgCountRef.current);
      msgCountRef.current = 0;
    }, 1000);
    return () => clearInterval(interval);
  }, [connected]);

  const sendMessage = useCallback((text) => {
    if (!text?.trim() || !wsRef.current || wsRef.current.readyState !== 1) return;
    wsRef.current.send(JSON.stringify({ type: "SEND_MESSAGE", text: text.trim() }));
  }, []);

  return {
    wsRef,
    wsReady,
    error,
    setError,
    activeGroup,
    setActiveGroup,
    groupMessages,
    groupMembers,
    totalOnline,
    msgPerSec,
    sendMessage,
    messagesLoading,
    lastReadMessageIdByGroup,
  };
}
