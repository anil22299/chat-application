/** WebSocket URL for live chat (used after login) */
export const WS_URL ="wss://aarav-uninventive-janell.ngrok-free.dev/ws";

/** Base URL for REST API (login, signup, conversations) */
export const API_BASE_URL ="https://aarav-uninventive-janell.ngrok-free.dev/api";

export const MAX_MESSAGES_PER_GROUP = 200;

/** Color themes for conversations (picked by id so each conversation has stable colors) */
const COLOR_THEMES = [
  { bg: "bg-emerald-950/80", accent: "text-emerald-400", dot: "text-emerald-400", pill: "bg-emerald-900/50 border-emerald-500/40", border: "border-emerald-500/50", badgeBg: "bg-emerald-500", bubbleMe: "bg-emerald-500", progress: "bg-emerald-500" },
  { bg: "bg-blue-950/80", accent: "text-blue-400", dot: "text-blue-400", pill: "bg-blue-900/50 border-blue-500/40", border: "border-blue-500/50", badgeBg: "bg-blue-500", bubbleMe: "bg-blue-500", progress: "bg-blue-500" },
  { bg: "bg-violet-950/80", accent: "text-violet-400", dot: "text-violet-400", pill: "bg-violet-900/50 border-violet-500/40", border: "border-violet-500/50", badgeBg: "bg-violet-500", bubbleMe: "bg-violet-500", progress: "bg-violet-500" },
  { bg: "bg-orange-950/80", accent: "text-orange-400", dot: "text-orange-400", pill: "bg-orange-900/50 border-orange-500/40", border: "border-orange-500/50", badgeBg: "bg-orange-500", bubbleMe: "bg-orange-500", progress: "bg-orange-500" },
  { bg: "bg-cyan-950/80", accent: "text-cyan-400", dot: "text-cyan-400", pill: "bg-cyan-900/50 border-cyan-500/40", border: "border-cyan-500/50", badgeBg: "bg-cyan-500", bubbleMe: "bg-cyan-500", progress: "bg-cyan-500" },
];

/** Stable color theme for any conversation id (no static group list). */
export function getGroupColor(conversationOrGroupId) {
  if (!conversationOrGroupId) return COLOR_THEMES[0];
  let n = 0;
  const s = String(conversationOrGroupId);
  for (let i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
  return COLOR_THEMES[n % COLOR_THEMES.length];
}
