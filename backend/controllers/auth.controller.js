/**
 * Auth controller: request/response handling. Delegates business logic to auth.service.
 */
import * as authService from "../services/auth.service.js";
import { createError } from "../middleware/errorHandler.js";

/**
 * POST /auth/login
 * Body: { country_code, phone_number }
 */
export async function login(req, res, next) {
  try {
    const { country_code, phone_number } = req.body;
    console.log("req.body in controller", req.body);
    
    const user = await authService.findByPhone(country_code, phone_number);
    if (!user) {
      return next(createError("User not found. Sign up first.", 404));
    }
    res.status(200).json({
      success: true,
      data: {
        user_id: user.user_id,
        display_name: user.display_name,
        phone_number: user.phone_number,
        country_code: user.country_code,
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /auth/signup
 * Body: { country_code, phone_number, display_name, about? }
 */
export async function signup(req, res, next) {
  try {
    const { country_code, phone_number, display_name, about, avatar_url } = req.body;
    const existing = await authService.findByPhone(country_code, phone_number);
    if (existing) {
      return next(createError("Phone number already registered. Log in instead.", 409));
    }
    let user;
    try {
      user = await authService.createUser({
        country_code,
        phone_number,
        display_name,
        about,
        avatar_url,
      });
    } catch (err) {
      if (err && err.code === "ER_DUP_ENTRY") {
        return next(createError("Phone number already registered. Log in instead.", 409));
      }
      throw err;
    }
    res.status(201).json({
      success: true,
      data: {
        user_id: user.user_id,
        display_name: user.display_name,
        phone_number: user.phone_number,
        country_code: user.country_code,
      },
    });
  } catch (err) {
    next(err);
  }
}
