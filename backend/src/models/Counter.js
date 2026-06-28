const mongoose = require("mongoose");

/**
 * Global auto-incrementing counter used by the Base-62 ID generator.
 * A single document with _id="url_seq" tracks the next available numeric ID.
 * findOneAndUpdate with $inc is atomic in MongoDB — safe under concurrent writes.
 */
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

schema.statics.nextId = async function () {
  const doc = await this.findOneAndUpdate(
    { _id: "url_seq" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true },
  );
  return doc.seq;
};

module.exports = mongoose.model("Counter", schema);
