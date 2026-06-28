const router = require("express").Router();
const { resolveShortCode } = require("../services/urlService");

router.get("/:shortCode", async (req, res, next) => {
  try {
    const url = await resolveShortCode(req.params.shortCode, {
      ip: req.ip,
      userAgent: req.headers["user-agent"],
    });

    if (!url)
      return res.status(404).json({ error: "Link not found or expired" });

    res.redirect(301, url);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
