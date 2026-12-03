/**
 * Lightweight in-memory rate limiter for public enquiry endpoints.
 * Prevents spam / abuse without adding an extra dependency.
 */

const store = new Map();

function rateLimit({ windowMs = 15 * 60 * 1000, max = 5, message } = {}) {
  return (req, res, next) => {
    const ip =
      (req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
      req.ip ||
      req.socket.remoteAddress ||
      "unknown";

    const now = Date.now();
    const entry = store.get(ip);

    if (!entry || entry.resetAt <= now) {
      store.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
      res.set("Retry-After", String(retryAfter));
      return res.status(429).json({
        success: false,
        message:
          message ||
          "Too many submissions from your device. Please wait a few minutes and try again.",
      });
    }

    return next();
  };
}

// Periodically clear expired entries so memory stays bounded.
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of store) {
    if (entry.resetAt <= now) store.delete(key);
  }
}, 5 * 60 * 1000).unref?.();

module.exports = { rateLimit };
