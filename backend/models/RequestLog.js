const mongoose = require("mongoose");

const requestLogSchema = new mongoose.Schema({
  endpointId: { type: String, required: true, index: true },
  method: String,
  headers: Object,
  query: Object,
  body: mongoose.Schema.Types.Mixed,
  ip: String,
  statusCode: Number,
  latencyMs: Number,
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 86400, // 24 hours TTL
  },
});

module.exports = mongoose.model("RequestLog", requestLogSchema);
