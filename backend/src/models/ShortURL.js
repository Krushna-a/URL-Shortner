const mongoose = require("mongoose");

const schema = new mongoose.Schema(
  {
    shortCode: { type: String, required: true, unique: true, index: true },
    originalUrl: { type: String, required: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    expiresAt: { type: Date, default: null },
    clickCount: { type: Number, default: 0 },
    lastAccessed: { type: Date, default: null },
  },
  { timestamps: true },
);

// sparse so docs without expiresAt aren't touched by the TTL job
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0, sparse: true });

module.exports = mongoose.model("ShortURL", schema);

