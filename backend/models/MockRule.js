const mongoose = require("mongoose");

const mockRuleSchema = new mongoose.Schema({
  endpointId: { type: String, required: true, unique: true },
  headerKey: { type: String, default: "x-mock-mode" },
  headerValue: { type: String, default: "rate-limit" },
  statusCode: { type: Number, default: 429 },
  delayMs: { type: Number, default: 2000 },
  responseBody: {
    type: String,
    default: '{"error":"Rate limit exceeded"}',
  },
});

module.exports = mongoose.model("MockRule", mockRuleSchema);
