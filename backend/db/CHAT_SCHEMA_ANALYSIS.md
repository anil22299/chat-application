# Chat schema analysis and flows

## Tables (from `chat_schema_export.sql`)

| Table | Purpose |
|-------|--------|
| **chat_users** | Registered users: `user_id` (PK), `phone_number`, `country_code`, `display_name`, `about`, `avatar_url`, `status`, `last_seen_at`, etc. |
| **chat_conversations** | Conversations: `conversation_id` (PK), `type` (direct, group, broadcast, channel), `created_by`, `last_message_id`, `last_activity_at`, `created_at`, `updated_at`. |
| **chat_conversation_participants** | Links users to conversations. A user is in a conversation if there is a row with `conversation_id`, `user_id`, and **`left_at IS NULL`**. Also stores `unread_count`, `last_read_message_id`, `is_muted`, `is_pinned`, `is_archived`, etc. |
| **chat_messages** | Messages: `message_id` (PK), `conversation_id`, `sender_id`, `type`, `content` (legacy), `reply_to_message_id`, `forwarded_from_id`, `is_forwarded`, `sent_at`, `deleted_at`. Actual content is in **chat_media_assets**. |
| **chat_media_assets** | Content parts per message: `media_id`, `message_id`, `uploaded_by`, `asset_order`, `type` (image, video, document, etc.). Text parts are stored as `type = 'document'` with `storage_url` = text body. |
| **chat_group_metadata** | Group/conversation metadata: `group_id`, `conversation_id`, `name`, `description`, `avatar_url`, etc. |
| **chat_contacts** | User’s contacts: `owner_user_id`, `contact_user_id`, `nickname`, `is_blocked`, etc. |
| **chat_status** / **chat_status_views** | Status (stories) and who viewed them. |

## Important relationships

- **User’s conversations** = `chat_conversation_participants` where `user_id = ?` and `left_at IS NULL`, joined with `chat_conversations`.
- **Messages of a conversation** = `chat_messages` where `conversation_id = ?`, joined with `chat_media_assets` for content, ordered by `sent_at`.
- **Who sent a message** = `chat_messages.sender_id`. Frontend shows `sender_id === loggedInUserId` on one side, others on the other side.

---

## Backend behaviour

### 1. When user “logs in” / connects to WS

- Frontend calls **GET /api/conversations?user_id=...** to load all conversations for that user.
- Frontend keeps that list (e.g. array of `conversation_id`) in state.

### 2. When user joins a conversation in WS

- Client sends: `{ type: "JOIN", userId, username, groupId }` where **groupId = conversation_id**.
- Backend:
  - Loads conversations for `userId` via `conversationService.listForUser(userId)` and stores them in **userConversations** (in-memory map: `userId → Set(conversation_id)`).
  - Checks that `groupId` is in that set; if not, returns `ERROR: Not a participant of this conversation`.
  - Adds the WS client to the room for that `conversation_id` so all messages for that conversation are broadcast to that room.

### 3. When chat is happening (listening by conversation_id)

- Messages are broadcast only to the WS “group” for that **conversation_id** (same as `groupId`).
- Only clients that successfully joined that conversation_id receive **NEW_MESSAGE** for it.
- Each **NEW_MESSAGE** payload includes **conversationId** (and **groupId**) so the frontend can filter.

### 4. When user clicks a conversation (load messages)

- Frontend calls **GET /api/conversations/:conversationId/messages?user_id=...** (optional: `limit`, `before` for pagination).
- Backend verifies the user is a participant (`chat_conversation_participants` where `conversation_id` and `user_id` and `left_at IS NULL`), then returns messages with `sender_id` and content (from `chat_media_assets`).
- Frontend shows each message: if **sender_id === logged-in user** → one side (e.g. right); otherwise → other side (e.g. left).

---

## Frontend responsibilities

1. **On login**
   - Call **GET /api/conversations?user_id=...** and store the list of conversations (and their `conversation_id`s) in state.

2. **WS: when listening for messages**
   - Keep a set/list of **conversation_id** for the logged-in user (from step 1; update when new conversations are created).
   - On every **NEW_MESSAGE** from the WS, check whether **payload.conversationId** is in that set.
   - Only if the user is present in that conversation, handle the message (e.g. append to the correct chat view).

3. **When user clicks a conversation**
   - Call **GET /api/conversations/:conversationId/messages?user_id=...** to load messages.
   - Render: **sender_id === loggedInUserId** on one side, all other senders on the other side.

4. **When opening a conversation in WS**
   - Send **JOIN** with `userId`, `username`, and `groupId` = **conversation_id** so the server allows joining and delivers **NEW_MESSAGE** for that conversation.

---

## API summary

| Method | Endpoint | Purpose |
|--------|----------|--------|
| GET | /api/conversations?user_id=... | List all conversations for the user (on login). |
| GET | /api/conversations/:conversationId/messages?user_id=...&limit=...&before=... | Get messages for a conversation (when user clicks it). |
| POST | /api/conversations | Create a new conversation. |

## WS messages

| type | direction | payload |
|------|-----------|--------|
| JOIN | client → server | `{ userId, username, groupId }` — groupId = conversation_id. |
| JOINED | server → client | After successful join. |
| NEW_MESSAGE | server → client | Includes `conversationId`, `senderId`, `text`, `assets`, `timestamp`, etc. Only sent to clients that joined that conversation_id. Frontend should only handle if `conversationId` is in the user’s conversation list. |
| SEND_MESSAGE | client → server | Same as before; conversation is the one joined with JOIN. |
