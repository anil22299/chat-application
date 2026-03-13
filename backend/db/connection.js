/**
 * MySQL connection pool. Services use this to run queries.
 */
import mysql from "mysql2/promise";
import { config } from "../config/index.js";

let pool = null;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      ...config.db,
      dateStrings: ["DATE", "DATETIME"],
    });
  }
  return pool;
}

export async function closePool() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}
