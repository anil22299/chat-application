/**
 * Conversation service: DB access for chat_conversations and related tables.
 * Tables:
 * - chat_conversations
 * - chat_group_metadata
 * - chat_conversation_participants
 */
import { getPool } from "../db/connection.js";
import { v4 as uuidv4 } from "uuid";

const TABLE = "chat_conversations";

/**
 * List conversations for a given user based on membership in chat_conversation_participants.
 * Only active memberships are returned (left_at IS NULL).
 * @param {string} userId
 * @returns {Promise<object[]>}
 */
export async function listForUser(userId) {
  const pool = getPool();
  const trimmedUserId = String(userId).trim();
  const [rows] = await pool.execute(
    `SELECT c.conversation_id,
            c.type,
            c.created_by,
            c.last_message_id,
            c.last_activity_at,
            c.disappearing_timer,
            c.created_at,
            c.updated_at,
            gm.group_id,
            gm.name       AS group_name,
            gm.avatar_url AS group_avatar_url
     FROM chat_conversation_participants p
     JOIN ${TABLE} c ON c.conversation_id = p.conversation_id
     LEFT JOIN chat_group_metadata gm ON gm.conversation_id = c.conversation_id
     WHERE p.user_id = ?
       AND p.left_at IS NULL
     ORDER BY COALESCE(c.last_activity_at, c.created_at) DESC`,
    [trimmedUserId]
  );
  return rows;
}

/**
 * Create a new conversation for a user and add participants.
 * Supports:
 * - type = "direct": creator + otherUserId; optional addToContacts to insert into chat_contacts; can also write chat_group_metadata when name is provided.
 * - type = "group": creator as superAdmin + optional participantUserIds; also writes chat_group_metadata.
 *
 * @param {object} params
 * @param {string} params.userId - Creator's user_id (also added as participant).
 * @param {string} [params.type="group"] - Conversation type: direct, group, broadcast, channel.
 * @param {string} [params.name] - Optional group name (for group conversations).
 * @param {string} [params.description] - Optional group description.
 * @param {string} [params.otherUserId] - Other user for direct conversations.
 * @param {boolean} [params.addToContacts=false] - If true (and type=direct), upsert contact row.
 * @param {string[]} [params.participantUserIds] - Additional participants for group conversations.
 * @returns {Promise<object>} The created conversation row.
 */
export async function createConversation({
  userId,
  type = "group",
  name,
  description,
  otherUserId,
  addToContacts = false,
  participantUserIds,
}) {
  const pool = getPool();
  const conn = await pool.getConnection();

  const trimmedUserId = String(userId).trim();
  const convType = String(type).trim() || "group";

  const conversationId = uuidv4();
  const participantId = uuidv4();

  // Optional: create separate group_id only for group conversations
  const groupId = uuidv4();

  try {
    await conn.beginTransaction();

    // 1) Insert into chat_conversations
    await conn.execute(
      `INSERT INTO ${TABLE} (conversation_id, type, created_by)
       VALUES (?, ?, ?)`,
      [conversationId, convType, trimmedUserId]
    );

    // 2) Insert creator into chat_conversation_participants
    await conn.execute(
      `INSERT INTO chat_conversation_participants (
         participant_id,
         conversation_id,
         user_id,
         role,
         added_by
       )
       VALUES (?, ?, ?, 'superAdmin', ?)`,
      [participantId, conversationId, trimmedUserId, trimmedUserId]
    );

    // 3) If it's a direct conversation, also add the other user as member
    if (convType === "direct" && otherUserId) {
      const otherId = String(otherUserId).trim();
      if (otherId && otherId !== trimmedUserId) {
        const otherParticipantId = uuidv4();
        await conn.execute(
          `INSERT INTO chat_conversation_participants (
             participant_id,
             conversation_id,
             user_id,
             role,
             added_by
           )
           VALUES (?, ?, ?, 'member', ?)`,
          [otherParticipantId, conversationId, otherId, trimmedUserId]
        );

        // Optionally add to contacts table
        if (addToContacts) {
          const contactId = uuidv4();
          try {
            await conn.execute(
              `INSERT INTO chat_contacts (
                 contact_id,
                 owner_user_id,
                 contact_user_id
               )
               VALUES (?, ?, ?)
               ON DUPLICATE KEY UPDATE synced_at = CURRENT_TIMESTAMP`,
              [contactId, trimmedUserId, otherId]
            );
          } catch {
            // ignore contact insert errors; conversation still succeeds
          }
        }
      }
    }

    // 4) If it's a group conversation OR a direct conversation with a custom name,
    //    add basic metadata and optional participants.
    if (convType === "group" || (convType === "direct" && name)) {
      const safeName =
        (name && String(name).trim().slice(0, 100)) ||
        `Group ${conversationId.slice(0, 8)}`;
      const safeDescription = description
        ? String(description).trim().slice(0, 65535)
        : null;

      await conn.execute(
        `INSERT INTO chat_group_metadata (
           group_id,
           conversation_id,
           name,
           description
         )
         VALUES (?, ?, ?, ?)`,
        [groupId, conversationId, safeName, safeDescription]
      );

      if (convType === "group" && Array.isArray(participantUserIds) && participantUserIds.length > 0) {
        const seen = new Set([trimmedUserId]);
        for (const raw of participantUserIds) {
          const uid = String(raw).trim();
          if (!uid || seen.has(uid)) continue;
          seen.add(uid);
          const pid = uuidv4();
          await conn.execute(
            `INSERT INTO chat_conversation_participants (
               participant_id,
               conversation_id,
               user_id,
               role,
               added_by
             )
             VALUES (?, ?, ?, 'member', ?)`,
            [pid, conversationId, uid, trimmedUserId]
          );
        }
      }
    }

    await conn.commit();

    // Return the created conversation row
    const [rows] = await conn.execute(
      `SELECT conversation_id,
              type,
              created_by,
              last_message_id,
              last_activity_at,
              disappearing_timer,
              created_at,
              updated_at
       FROM ${TABLE}
       WHERE conversation_id = ?`,
      [conversationId]
    );

    return rows[0];
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

