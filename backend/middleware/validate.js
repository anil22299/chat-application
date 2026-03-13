/**
 * Simple request validation. Use in routes before controller.
 */

export function requireFields(fields) {
  return (req, res, next) => {
    const missing = fields.filter((f) => {
      const v = req.body[f];
      return v === undefined || (typeof v === "string" && !v.trim());
    });
    if (missing.length) {
      return res.status(400).json({
        success: false,
        error: { message: `Missing or empty: ${missing.join(", ")}` },
      });
    }
    next();
  };
}
