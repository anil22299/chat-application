/**
 * Message service: every message is stored in 2 tables.
 * 1. chat_messages – reply/forward metadata only (reply_to_message_id, forwarded_from_id, is_forwarded, forward_count).
 * 2. chat_media_assets – actual content in order: text, file, emoji etc. (one row per part, same message_id, asset_order 0,1,2...).
 */
import { getPool } from "../db/connection.js";
import { v4 as uuidv4 } from "uuid";

const MESSAGES_TABLE = "chat_messages";
const MEDIA_TABLE = "chat_media_assets";
const CONV_TABLE = "chat_conversations";

const VALID_MSG_TYPES = ["text", "image", "video", "audio", "document", "location", "contact", "sticker", "poll", "mixed", "deleted"];
const VALID_ASSET_TYPES = ["text", "image", "video", "audio", "document", "sticker", "gif", "reaction"];
// DB ENUM may not include 'text' or 'mixed'; we store text parts as 'document', message type as 'text' when mixed
const DB_ASSET_TYPES = ["image", "video", "audio", "document", "sticker", "gif", "reaction"];
const DB_MSG_TYPES = ["text", "image", "video", "audio", "document", "location", "contact", "sticker", "poll", "deleted"];

/**
 * Create a message: one row in chat_messages (reply/forward metadata), N rows in chat_media_assets (content parts in order).
 * @param {object} params
 * @param {string} params.conversationId
 * @param {string} params.senderId
 * @param {string} [params.replyToMessageId]
 * @param {string} [params.forwardedFromId]
 * @param {boolean} [params.isForwarded=false]
 * @param {number} [params.forwardCount=0]
 * @param {string} [params.clientMessageId]
 * @param {Array<{ type: string, content?: string, storage_url?: string, thumbnail_url?: string, mime_type?: string, file_size_bytes?: number, width?: number, height?: number }>} params.assets - ordered parts (text, file, emoji); at least one required
 * @returns {Promise<{ messageId: string, sentAt: string, assets: object[] }>}
 */
export async function createMessage({
  conversationId,
  senderId,
  replyToMessageId = null,
  forwardedFromId = null,
  isForwarded = false,
  forwardCount = 0,
  clientMessageId = null,
  assets = [],
}) {
  const pool = getPool();
  const conn = await pool.getConnection();

  const conversation_id = String(conversationId).trim();
  const sender_id = String(senderId).trim();
  const reply_to = replyToMessageId ? String(replyToMessageId).trim() : null;
  const forwarded_from = forwardedFromId ? String(forwardedFromId).trim() : null;
  const client_id = clientMessageId ? String(clientMessageId).trim().slice(0, 64) : null;
  const parts = Array.isArray(assets) ? assets : [];

  if (parts.length === 0) {
    const err = new Error("At least one content part (asset) is required");
    err.code = "BAD_REQUEST";
    throw err;
  }

  try {
    await conn.beginTransaction();

    const [participants] = await conn.execute(
      `SELECT 1 FROM chat_conversation_participants
       WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL`,
      [conversation_id, sender_id]
    );
    if (participants.length === 0) {
      const err = new Error("Sender is not a participant of this conversation");
      err.code = "FORBIDDEN";
      throw err;
    }

    const message_id = uuidv4();
    const now = new Date().toISOString().slice(0, 19).replace("T", " ");
    const msgType = parts.length > 1 ? "mixed" : (VALID_MSG_TYPES.includes(parts[0].type) ? parts[0].type : "text");
    const dbMsgType = DB_MSG_TYPES.includes(msgType) ? msgType : "text";

    // 1) chat_messages: only reply/forward metadata (and conversation/sender/sent_at)
    await conn.execute(
      `INSERT INTO ${MESSAGES_TABLE} (
        message_id, conversation_id, sender_id, type,
        reply_to_message_id, forwarded_from_id, is_forwarded, forward_count,
        client_message_id, sent_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [message_id, conversation_id, sender_id, dbMsgType, reply_to, forwarded_from, isForwarded ? 1 : 0, Math.max(0, forwardCount), client_id, now]
    );

    // 2) chat_media_assets: one row per part (text, file, emoji) in order. Text stored in storage_url when type='text'.
    const insertedAssets = [];
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i];
      const assetType = VALID_ASSET_TYPES.includes(a.type) ? a.type : "text";
      const isText = assetType === "text";
      const textValue = isText && a.content != null ? String(a.content).trim() : null;
      const urlValue = !isText && a.storage_url != null ? String(a.storage_url).trim() : null;
      const storage_url = isText ? (textValue || "") : urlValue;
      if (isText && !textValue && !urlValue) continue;
      if (!isText && !urlValue) continue;

      const media_id = uuidv4();
      const dbType = isText ? "document" : (DB_ASSET_TYPES.includes(assetType) ? assetType : "document");
      await conn.execute(
        `INSERT INTO ${MEDIA_TABLE} (
          media_id, uploaded_by, message_id, asset_order, type,
          storage_url, cdn_url, thumbnail_url, mime_type, file_size_bytes, width, height
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          media_id,
          sender_id,
          message_id,
          i,
          dbType,
          storage_url,
          a.cdn_url || null,
          a.thumbnail_url || null,
          a.mime_type || null,
          a.file_size_bytes ?? null,
          a.width ?? null,
          a.height ?? null,
        ]
      );
      insertedAssets.push({
        media_id,
        asset_order: i,
        type: assetType,
        content: isText ? storage_url : undefined,
        storage_url: !isText ? storage_url : undefined,
        thumbnail_url: a.thumbnail_url || undefined,
      });
    }

    if (insertedAssets.length === 0) {
      const err = new Error("At least one valid content part (text, file, or emoji) is required");
      err.code = "BAD_REQUEST";
      throw err;
    }

    await conn.execute(
      `UPDATE ${CONV_TABLE}
       SET last_message_id = ?, last_activity_at = ?
       WHERE conversation_id = ?`,
      [message_id, now, conversation_id]
    );

    await conn.commit();

    return {
      messageId: message_id,
      conversationId: conversation_id,
      senderId: sender_id,
      type: msgType,
      replyToMessageId: reply_to || undefined,
      forwardedFromId: forwarded_from || undefined,
      isForwarded,
      forwardCount: Math.max(0, forwardCount),
      sentAt: now,
      assets: insertedAssets,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/**
 * Fetch messages for a conversation. Caller must be a participant.
 * @param {object} params
 * @param {string} params.conversationId
 * @param {string} params.userId - Current user (must be participant)
 * @param {number} [params.limit=50]
 * @param {string} [params.before] - Optional message_id or sent_at cursor for pagination (older messages)
 * @returns {Promise<{ messages: object[], hasMore: boolean }>}
 */
export async function getMessagesForConversation({ conversationId, userId, limit = 50, before = null }) {
  const pool = getPool();
  const convId = String(conversationId).trim();
  const uid = String(userId).trim();
  const lim = Math.min(100, Math.max(1, parseInt(limit, 10) || 50));

  const [participants] = await pool.execute(
    `SELECT 1 FROM chat_conversation_participants
     WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL`,
    [convId, uid]
  );
  if (participants.length === 0) {
    const err = new Error("You are not a participant of this conversation");
    err.code = "FORBIDDEN";
    throw err;
  }

  const [participantRow] = await pool.execute(
    `SELECT last_read_message_id, last_read_at
     FROM chat_conversation_participants
     WHERE conversation_id = ? AND user_id = ? AND left_at IS NULL
     LIMIT 1`,
    [convId, uid]
  );
  const lastRead = participantRow[0] || {};
  const last_read_message_id = lastRead.last_read_message_id || null;
  const last_read_at = lastRead.last_read_at || null;

  let orderCondition = "ORDER BY m.sent_at DESC";
  let cursorCondition = "";
  const queryParams = [convId];

  if (before) {
    const beforeTrim = String(before).trim();
    if (beforeTrim.length === 36 && beforeTrim.includes("-")) {
      cursorCondition = "AND m.sent_at < (SELECT sent_at FROM chat_messages WHERE message_id = ?)";
      queryParams.push(beforeTrim);
    } else {
      cursorCondition = "AND m.sent_at < ?";
      queryParams.push(beforeTrim);
    }
  }
  // Pass limit as string to avoid ER_WRONG_ARGUMENTS (MySQL 8.0.22+ rejects LIMIT as DOUBLE)
  queryParams.push(String(lim));

  const [rows] = await pool.execute(
    `SELECT m.message_id, m.conversation_id, m.sender_id, m.type AS msg_type,
            m.reply_to_message_id, m.forwarded_from_id, m.is_forwarded, m.forward_count,
            m.sent_at, m.deleted_at,
            a.media_id, a.asset_order, a.type AS asset_type, a.storage_url, a.thumbnail_url, a.mime_type
     FROM chat_messages m
     LEFT JOIN chat_media_assets a ON a.message_id = m.message_id
     WHERE m.conversation_id = ? ${cursorCondition}
     ${orderCondition}
     LIMIT ?`,
    queryParams
  );

  const byMessage = new Map();
  for (const r of rows) {
    if (!byMessage.has(r.message_id)) {
      byMessage.set(r.message_id, {
        message_id: r.message_id,
        conversation_id: r.conversation_id,
        sender_id: r.sender_id,
        type: r.msg_type,
        reply_to_message_id: r.reply_to_message_id || undefined,
        forwarded_from_id: r.forwarded_from_id || undefined,
        is_forwarded: Boolean(r.is_forwarded),
        sent_at: r.sent_at,
        deleted_at: r.deleted_at || undefined,
        assets: [],
      });
    }
    if (r.media_id) {
      const isText = r.asset_type === "document" && r.storage_url && !r.storage_url.startsWith("http");
      const msg = byMessage.get(r.message_id);
      msg.assets.push({
        asset_order: r.asset_order,
        type: isText ? "text" : (r.asset_type || "document"),
        content: isText ? r.storage_url : undefined,
        storage_url: !isText ? r.storage_url : undefined,
        thumbnail_url: r.thumbnail_url || undefined,
        mime_type: r.mime_type || undefined,
      });
    }
  }

  for (const msg of byMessage.values()) {
    msg.assets.sort((a, b) => (a.asset_order ?? 0) - (b.asset_order ?? 0));
  }

  const messages = [...byMessage.values()]
    .sort((a, b) => new Date(a.sent_at) - new Date(b.sent_at));
  const hasMore = rows.length >= lim;

  return {
    messages,
    hasMore,
    last_read_message_id,
    last_read_at: last_read_at || undefined,
  };
}
