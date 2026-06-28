const mongoose = require("mongoose");

const schema = new mongoose.Schema({
  shortCode: { type: String, required: true, index: true },
  ipAddress: { type: String, default: null },
  userAgent: { type: String, default: null },
  timestamp: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Analytics", schema);
