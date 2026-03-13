/**
 * Mount all API routes.
 */
import { Router } from "express";
import authRoutes from "./auth.routes.js";
import conversationRoutes from "./conversation.routes.js";
import contactRoutes from "./contact.routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/conversations", conversationRoutes);
router.use("/contacts", contactRoutes);

export default router;
