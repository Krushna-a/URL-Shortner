const rateLimit = require("express-rate-limit");

/**
 * Rate limiting strategy:
 * - When Redis is available (production/Docker): uses rate-limit-redis so
 *   counters are shared across all horizontally scaled backend instances.
 * - When Redis is unavailable (local dev without Redis): falls back to
 *   express-rate-limit's default in-memory store automatically.
 *
 * The store is built lazily on first request so a missing Redis at startup
 * never crashes the server.
 */

let redisStoreCache = null;

const getRedisStore = async (prefix) => {
  try {
    const { RedisStore } = require("rate-limit-redis");
    const { getRedisClient } = require("../config/redis");
    const redis = getRedisClient();

    // Test the connection is alive before committing to the Redis store
    await redis.ping();

    return new RedisStore({
      sendCommand: (...args) => redis.call(...args),
      prefix,
    });
  } catch {
    return null; // Redis unavailable — caller will use in-memory fallback
  }
};

// Build a limiter whose store is resolved once on first use
const buildLimiter = (opts) => {
  let store = undefined;
  let storeResolved = false;

  return async (req, res, next) => {
    // Resolve store once
    if (!storeResolved) {
      storeResolved = true;
      store = (await getRedisStore(opts.prefix)) ?? undefined;
    }

    // Build the actual limiter (cached after first request)
    if (!opts._limiter) {
      opts._limiter = rateLimit({
        windowMs: opts.windowMs,
        max: opts.max,
        message: opts.message,
        standardHeaders: true,
        legacyHeaders: false,
        ...(store ? { store } : {}),
      });
    }

    return opts._limiter(req, res, next);
  };
};

const shortenLimiter = buildLimiter({
  prefix: "rl:shorten:",
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: { error: "Too many requests, please try again later." },
});

const apiLimiter = buildLimiter({
  prefix: "rl:api:",
  windowMs: 60 * 1000,
  max: 120,
  message: { error: "Rate limit exceeded." },
});

module.exports = { shortenLimiter, apiLimiter };
