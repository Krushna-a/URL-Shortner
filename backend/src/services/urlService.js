const validUrl = require("valid-url");
const ShortURL = require("../models/ShortURL");
const Analytics = require("../models/Analytics");
const Counter = require("../models/Counter");
const { encode } = require("./base62");
const { getRedisClient } = require("../config/redis");

const TTL = parseInt(process.env.CACHE_TTL) || 3600;

/**
 * URL Shortening — Base-62 approach
 *
 * Flow:
 *  1. Validate the long URL
 *  2. If a custom alias was supplied, check uniqueness and use it directly
 *  3. Otherwise: get the next globally unique numeric ID from the Counter
 *     collection and encode it as a Base-62 string
 *  4. Collisions are mathematically impossible for generated codes (sequential
 *     IDs always map to distinct strings). Custom aliases still get a uniqueness
 *     check against the DB.
 *  5. Persist to MongoDB; cache is populated lazily on first read (cache-aside)
 */
async function createShortURL({ originalUrl, customAlias, expiresAt, userId }) {
  if (!validUrl.isWebUri(originalUrl)) {
    const e = new Error("Invalid URL");
    e.status = 400;
    throw e;
  }

  let code;

  if (customAlias) {
    // Custom aliases must only contain alphanumeric characters + hyphens
    if (!/^[a-zA-Z0-9-]+$/.test(customAlias)) {
      const e = new Error(
        "Custom alias may only contain letters, numbers, and hyphens",
      );
      e.status = 400;
      throw e;
    }
    const taken = await ShortURL.findOne({ shortCode: customAlias });
    if (taken) {
      const e = new Error("That alias is already taken");
      e.status = 409;
      throw e;
    }
    code = customAlias;
  } else {
    // Base-62 encoding of the next sequential ID — collision-free by design
    const id = await Counter.nextId();
    code = encode(id);
  }

  const doc = await ShortURL.create({
    shortCode: code,
    originalUrl,
    userId: userId || null,
    expiresAt: expiresAt || null,
  });

  return doc;
}

/**
 * Cache-aside read:
 *   1. Check Redis for url:<shortCode>
 *   2. Cache hit  → return immediately
 *   3. Cache miss → query MongoDB, populate cache, return
 *   4. Redis down → fall through to MongoDB silently
 */
async function getUrl(shortCode) {
  const redis = getRedisClient();

  try {
    const hit = await redis.get(`url:${shortCode}`);
    if (hit) return hit;
  } catch (_) {
    // Redis unavailable — continue to MongoDB
  }

  const doc = await ShortURL.findOne({ shortCode });
  if (!doc) return null;

  try {
    await redis.set(`url:${shortCode}`, doc.originalUrl, "EX", TTL);
  } catch (_) {}

  return doc.originalUrl;
}

/**
 * Resolve a short code → original URL.
 * Analytics and click-count updates happen after the redirect response is sent
 * (via setImmediate) so they never add latency to the user-facing redirect.
 */
async function resolveShortCode(shortCode, meta = {}) {
  const url = await getUrl(shortCode);
  if (!url) return null;

  setImmediate(async () => {
    try {
      await Analytics.create({
        shortCode,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
      });
      await ShortURL.updateOne(
        { shortCode },
        { $inc: { clickCount: 1 }, $set: { lastAccessed: new Date() } },
      );
    } catch (_) {}
  });

  return url;
}

async function getAnalytics(shortCode) {
  const doc = await ShortURL.findOne({ shortCode }).lean();
  if (!doc) return null;

  const clicks = await Analytics.find({ shortCode })
    .sort({ timestamp: -1 })
    .limit(100)
    .lean();

  return { record: doc, events: clicks };
}

async function deleteURL(id, userId) {
  const doc = await ShortURL.findOneAndDelete({ _id: id, userId });
  if (!doc) return false;

  try {
    await getRedisClient().del(`url:${doc.shortCode}`);
  } catch (_) {}

  return true;
}

async function getUserURLs(userId) {
  return ShortURL.find({ userId }).sort({ createdAt: -1 }).lean();
}

module.exports = {
  createShortURL,
  resolveShortCode,
  getAnalytics,
  deleteURL,
  getUserURLs,
};
