const router = require("express").Router();
const {
  createShortURL,
  getAnalytics,
  deleteURL,
  getUserURLs,
} = require("../services/urlService");
const { authMiddleware, optionalAuth } = require("../middleware/auth");
const { shortenLimiter } = require("../middleware/rateLimiter");

// Shared handler so both route paths behave identically
async function handleShorten(req, res, next) {
  try {
    const { originalUrl, customAlias, expiresAt } = req.body;
    const doc = await createShortURL({
      originalUrl,
      customAlias,
      expiresAt,
      userId: req.user?.id,
    });
    res.status(201).json({
      shortUrl: `${process.env.BASE_URL}/${doc.shortCode}`,
      shortCode: doc.shortCode,
      expiresAt: doc.expiresAt,
    });
  } catch (err) {
    next(err);
  }
}

// Original endpoint
router.post("/shorten", shortenLimiter, optionalAuth, handleShorten);

// Spec-aligned endpoint: POST /api/v1/data/shorten
router.post("/v1/data/shorten", shortenLimiter, optionalAuth, handleShorten);

router.get("/analytics/:shortCode", async (req, res, next) => {
  try {
    const data = await getAnalytics(req.params.shortCode);
    if (!data) return res.status(404).json({ error: "Not found" });
    res.json(data);
  } catch (err) {
    next(err);
  }
});

router.delete("/url/:id", authMiddleware, async (req, res, next) => {
  try {
    const ok = await deleteURL(req.params.id, req.user.id);
    if (!ok) return res.status(404).json({ error: "Not found or not yours" });
    res.json({ message: "Deleted" });
  } catch (err) {
    next(err);
  }
});

router.get("/urls", authMiddleware, async (req, res, next) => {
  try {
    res.json(await getUserURLs(req.user.id));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
