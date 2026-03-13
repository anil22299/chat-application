/**
 * API client for backend REST endpoints.
 */
import { API_BASE_URL } from "@/constants/groups";

async function request(path, options = {}) {
  const url = `${API_BASE_URL}${path}`;

  // Add ngrok header to bypass browser warning page when tunneling backend
  const ngrokHeaders =
    url.includes("ngrok-free.dev") || url.includes("ngrok.io")
      ? { "ngrok-skip-browser-warning": "true" }
      : {};

  const res = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...ngrokHeaders,
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error?.message || res.statusText || "Request failed");
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export const api = {
  /** POST /auth/login — body: { country_code, phone_number } */
  async login(body) {
    return request("/auth/login", { method: "POST", body: JSON.stringify(body) });
  },

  /** POST /auth/signup — body: { country_code, phone_number, display_name, about? } */
  async signup(body) {
    return request("/auth/signup", { method: "POST", body: JSON.stringify(body) });
  },

  /** GET /conversations?user_id=... — list conversations for the current user */
  async listConversations(userId) {
    const params = new URLSearchParams({ user_id: String(userId || "").trim() });
    return request(`/conversations?${params.toString()}`, { method: "GET" });
  },

  /**
   * GET /conversations/:conversationId/messages?user_id=...&limit=...&before=...
   * Returns previous messages for the conversation (for history when opening a chat).
   */
  async getConversationMessages(conversationId, userId, { limit = 50, before = null } = {}) {
    const params = new URLSearchParams({ user_id: String(userId || "").trim() });
    if (limit != null) params.set("limit", String(limit));
    if (before != null && String(before).trim()) params.set("before", String(before).trim());
    return request(`/conversations/${encodeURIComponent(conversationId)}/messages?${params.toString()}`, { method: "GET" });
  },

  /**
   * POST /conversations
   * body:
   * - Common: { user_id, type?, name?, description? }
   * - Direct: { type: "direct", other_user_id, add_to_contacts? }
   * - Group:  { type: "group", name?, description?, participant_user_ids?: string[] }
   */
  async createConversation(payload) {
    const body = {
      ...payload,
      ...(payload?.user_id ? { user_id: String(payload.user_id).trim() } : {}),
    };
    return request("/conversations", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  /** GET /contacts?owner_user_id=... — list contacts for the current user */
  async listContacts(ownerUserId) {
    const params = new URLSearchParams({
      owner_user_id: String(ownerUserId || "").trim(),
    });
    return request(`/contacts?${params.toString()}`, { method: "GET" });
  },

  /** POST /contacts — body: { owner_user_id, contact_user_id, nickname? } */
  async createContact({ owner_user_id, contact_user_id, nickname }) {
    const body = {
      owner_user_id: String(owner_user_id || "").trim(),
      contact_user_id: String(contact_user_id || "").trim(),
      ...(nickname ? { nickname } : {}),
    };
    return request("/contacts", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },

  /**
   * POST /contacts/with-conversation
   * Body: { owner_user_id, country_code, phone_number, display_name }
   * - If the phone is not in chat_users, creates a user.
   * - Creates/ensures a contact row.
   * - Creates a direct conversation + participants + metadata (name = display_name).
   */
  async createContactWithConversation({ owner_user_id, country_code, phone_number, display_name }) {
    const body = {
      owner_user_id: String(owner_user_id || "").trim(),
      country_code: String(country_code || "").trim(),
      phone_number: String(phone_number || "").trim(),
      display_name: String(display_name || "").trim(),
    };
    return request("/contacts/with-conversation", {
      method: "POST",
      body: JSON.stringify(body),
    });
  },
};
