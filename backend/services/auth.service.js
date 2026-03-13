/**
 * Auth service: all DB access for auth lives here.
 * Table: chat_users (user_id PK, phone_number AK, country_code, display_name, about, ...)
 */
import { getPool } from "../db/connection.js";
import { v4 as uuidv4 } from "uuid";

const TABLE = "chat_users";

/**
 * Find user by country_code + phone_number. Returns null if not found or deleted.
 * @param {string} countryCode
 * @param {string} phoneNumber
 * @returns {Promise<object|null>} user row (without sensitive fields) or null
 */
export async function findByPhone(countryCode, phoneNumber) {
  const pool = getPool();
  const [rows] = await pool.execute(
    `SELECT user_id, phone_number, country_code, display_name, about, avatar_url, status, last_seen_at, is_verified, is_banned, created_at
     FROM ${TABLE}
     WHERE country_code = ? AND phone_number = ? AND deleted_at IS NULL`,
    [String(countryCode).trim(), String(phoneNumber).trim()]
  );
  return rows[0] || null;
}

/**
 * Create a new user. Throws if phone_number already exists.
 * @param {object} params
 * @param {string} params.country_code
 * @param {string} params.phone_number
 * @param {string} params.display_name
 * @param {string} [params.about]
 * @param {string} [params.avatar_url]
 * @returns {Promise<object>} created user (safe fields)
 */
export async function createUser({ country_code, phone_number, display_name, about, avatar_url }) {
  const pool = getPool();
  const user_id = uuidv4();
  const phone = String(phone_number).trim();
  const cc = String(country_code).trim();
  const name = String(display_name).trim();

  await pool.execute(
    `INSERT INTO ${TABLE} (user_id, phone_number, country_code, display_name, about, avatar_url, status, is_verified, is_banned)
     VALUES (?, ?, ?, ?, ?, ?, 'offline', 0, 0)`,
    [
      user_id,
      phone,
      cc,
      name,
      about ? String(about).trim().slice(0, 65535) : null,
      avatar_url ? String(avatar_url).trim().slice(0, 65535) : null,
    ]
  );

  const [rows] = await pool.execute(
    `SELECT user_id, phone_number, country_code, display_name, about, avatar_url, status, last_seen_at, is_verified, is_banned, created_at
     FROM ${TABLE}
     WHERE user_id = ?`,
    [user_id]
  );
  return rows[0];
}
