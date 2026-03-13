/**
 * Contact service: DB access for chat_contacts.
 * Table: chat_contacts (contact_id PK, owner_user_id FK, contact_user_id FK, nickname, is_blocked, ...)
 */
import { getPool } from "../db/connection.js";
import { v4 as uuidv4 } from "uuid";

const TABLE = "chat_contacts";

/**
 * List contacts for an owner user.
 * @param {string} ownerUserId
 * @returns {Promise<object[]>}
 */
export async function listForOwner(ownerUserId) {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT contact_id,
            owner_user_id,
            contact_user_id,
            nickname,
            is_blocked,
            blocked_at,
            synced_at
     FROM ${TABLE}
     WHERE owner_user_id = ?
     ORDER BY nickname IS NULL, nickname ASC`,
    [String(ownerUserId).trim()]
  );
  return rows;
}

/**
 * Create or get a contact between owner and contact_user.
 * If a row already exists (unique owner_user_id + contact_user_id), returns it.
 * @param {object} params
 * @param {string} params.ownerUserId
 * @param {string} params.contactUserId
 * @param {string} [params.nickname]
 * @returns {Promise<object>} created or existing contact row
 */
export async function createContact({ ownerUserId, contactUserId, nickname }) {
  const pool = getPool();
  const owner = String(ownerUserId).trim();
  const contact = String(contactUserId).trim();
  const nick = nickname ? String(nickname).trim().slice(0, 100) : null;

  // Try insert, fall back to select on duplicate
  const contact_id = uuidv4();
  try {
    await pool.execute(
      `INSERT INTO ${TABLE} (
         contact_id,
         owner_user_id,
         contact_user_id,
         nickname
       )
       VALUES (?, ?, ?, ?)`,
      [contact_id, owner, contact, nick]
    );
  } catch (err) {
    // 1062 = duplicate key
    if (err.code !== "ER_DUP_ENTRY" && err.errno !== 1062) {
      throw err;
    }
  }

  const [rows] = await pool.execute(
    `SELECT contact_id,
            owner_user_id,
            contact_user_id,
            nickname,
            is_blocked,
            blocked_at,
            synced_at
     FROM ${TABLE}
     WHERE owner_user_id = ? AND contact_user_id = ?`,
    [owner, contact]
  );
  return rows[0];
}

