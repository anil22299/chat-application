/**
 * Auth routes: login and signup.
 */
import { Router } from "express";
import * as authController from "../controllers/auth.controller.js";
import { requireFields } from "../middleware/validate.js";

const router = Router();

router.post(
  "/login",
  requireFields(["country_code", "phone_number"]),
  authController.login
);

router.post(
  "/signup",
  requireFields(["country_code", "phone_number", "display_name"]),
  authController.signup
);

export default router;
