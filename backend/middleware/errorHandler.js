/**
 * Global error handler. Controllers pass errors to next(err).
 */
import { config } from "../config/index.js";

const isProd = config.isProd;

/**
 * @param {Error} err
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export function errorHandler(err, req, res, next) {
  const status = err.statusCode || err.status || 500;
  const message = err.message || "Internal server error";

  if (!isProd && status >= 500) {
    console.error(err);
  }

  res.status(status).json({
    success: false,
    error: {
      message: isProd && status >= 500 ? "Internal server error" : message,
      ...(err.code && !isProd && { code: err.code }),
    },
  });
}

/** Build an error with statusCode for next(err) */
export function createError(message, statusCode = 500) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}
