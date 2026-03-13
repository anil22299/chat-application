/**
 * Conversation routes: list and create conversations for a user.
 */
import { Router } from "express";
import * as conversationController from "../controllers/conversation.controller.js";

const router = Router();

// GET /api/conversations?user_id=...
router.get("/", conversationController.listMyConversations);

// GET /api/conversations/:conversationId/messages?user_id=...&limit=...&before=...
router.get("/:conversationId/messages", conversationController.getConversationMessages);

// POST /api/conversations
router.post("/", conversationController.createConversation);

export default router;

