/**
 * Contact routes: list and create contacts for a user.
 */
import { Router } from "express";
import * as contactController from "../controllers/contact.controller.js";

const router = Router();

// GET /api/contacts?owner_user_id=...
router.get("/", contactController.listMyContacts);

// POST /api/contacts
router.post("/", contactController.createContact);

// POST /api/contacts/with-conversation
router.post("/with-conversation", contactController.createContactWithConversation);

export default router;

