/**
 * Application config from environment.
 * Production: set NODE_ENV=production and provide real env vars.
 */
import dotenv from "dotenv";

dotenv.config();

const NODE_ENV = process.env.NODE_ENV || "development";
const isProd = NODE_ENV === "production";

export const config = {
  env: NODE_ENV,
  isProd,

  port: Number(process.env.PORT) || 8080,

  db: {
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "Apple#123",
    database: process.env.DB_NAME || "chat",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  },

  /** CORS: allowed origins for API (comma-separated in production) */
  corsOrigins: process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(",").map((s) => s.trim())
    : ["http://localhost:5173", "http://localhost:3000", "http://127.0.0.1:5173"],
};
