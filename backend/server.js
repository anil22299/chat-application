/**
 * Production-ready server: HTTP API (Express) + WebSocket on same port.
 * - REST: http://localhost:PORT/api/*
 * - WebSocket: ws://localhost:PORT/ws
 * - Health: http://localhost:PORT/health
 */
import http from "http";
import { config } from "./config/index.js";
import app from "./app.js";
import { attachWs } from "./ws/chat.js";

const PORT = config.port;
const server = http.createServer(app);

attachWs(server);

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`\n❌ Port ${PORT} is in use. Try: lsof -ti :${PORT} | xargs kill -9\n`);
  } else {
    console.error("Server error:", err.message);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`🚀 Server listening on http://localhost:${PORT}`);
  console.log(`   API:    http://localhost:${PORT}/api`);
  console.log(`   WS:     ws://localhost:${PORT}/ws`);
  console.log(`   Health: http://localhost:${PORT}/health`);
});
