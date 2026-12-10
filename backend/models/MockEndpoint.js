const mongoose = require("mongoose");

const ruleSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    headerKey: { type: String, default: "x-mock-mode" },
    headerValue: { type: String, default: "rate-limit" },
    statusCode: { type: Number, default: 429 },
    delayMs: { type: Number, default: 0 },
    responseBody: { type: String, default: '{"error":"Mocked response"}' },
    enabled: { type: Boolean, default: true },
  },
  { _id: false, id: false }
);

const mockEndpointSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    endpointId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: "Ingress" },
    isDemo: { type: Boolean, default: false },
    rules: { type: [ruleSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("MockEndpoint", mockEndpointSchema);
