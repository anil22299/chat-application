/**
 * Conversation controller: request/response handling for chat_conversations.
 */
import * as conversationService from "../services/conversation.service.js";
import * as messageService from "../services/message.service.js";
import { createError } from "../middleware/errorHandler.js";

/**
 * GET /conversations
 * Query: user_id (required) — current user's ID
 */
export async function listMyConversations(req, res, next) {
  try {
    const userId = req.query.user_id || req.query.userId;
    if (!userId || !String(userId).trim()) {
      return next(createError("user_id query parameter is required", 400));
    }

    const conversations = await conversationService.listForUser(userId);
    res.status(200).json({
      success: true,
      data: conversations,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /conversations/:conversationId/messages
 * Query: user_id (required), limit (optional), before (optional cursor: message_id or sent_at)
 * Returns messages for the conversation; sender_id indicates who sent each message
 * (frontend: show sender_id === logged-in user on one side, others on the other side).
 */
export async function getConversationMessages(req, res, next) {
  try {
    const { conversationId } = req.params;
    const userId = req.query.user_id || req.query.userId;
    const limit = req.query.limit;
    const before = req.query.before || null;

    if (!userId || !String(userId).trim()) {
      return next(createError("user_id query parameter is required", 400));
    }
    if (!conversationId || !String(conversationId).trim()) {
      return next(createError("conversation_id is required", 400));
    }

    const { messages, hasMore, last_read_message_id, last_read_at } = await messageService.getMessagesForConversation({
      conversationId,
      userId,
      limit,
      before,
    });

    res.status(200).json({
      success: true,
      data: {
        messages,
        hasMore,
        last_read_message_id: last_read_message_id || undefined,
        last_read_at: last_read_at || undefined,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /conversations
 * Body:
 * - Common: { user_id, type?, name?, description? }
 * - Direct: { type: "direct", other_user_id, add_to_contacts? }
 * - Group:  { type: "group", name?, description?, participant_user_ids?: string[] }
 * Creates a new conversation and adds participants.
 */
export async function createConversation(req, res, next) {
  try {
    const {
      user_id,
      userId,
      type,
      name,
      description,
      other_user_id,
      otherUserId,
      add_to_contacts,
      addToContacts,
      participant_user_ids,
      participantUserIds,
    } = req.body || {};
    const effectiveUserId = user_id || userId;

    if (!effectiveUserId || !String(effectiveUserId).trim()) {
      return next(createError("user_id is required", 400));
    }

    const conversation = await conversationService.createConversation({
      userId: effectiveUserId,
      type,
      name,
      description,
      otherUserId: other_user_id || otherUserId,
      addToContacts: Boolean(add_to_contacts ?? addToContacts),
      participantUserIds: participant_user_ids || participantUserIds,
    });

    res.status(201).json({
      success: true,
      data: conversation,
    });
  } catch (err) {
    next(err);
  }
}

