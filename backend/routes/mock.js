const express = require("express");
const rateLimit = require("express-rate-limit");
const RequestLog = require("../models/RequestLog");
const MockRule = require("../models/MockRule");
const { isDBConnected } = require("../config/db");
const { addClient, removeClient, broadcastSSE } = require("../services/sse");

const router = express.Router();

const memoryLogs = {};
const memoryRules = {
  ep_9x2k1: {
    endpointId: "ep_9x2k1",
    headerKey: "x-mock-mode",
    headerValue: "rate-limit",
    statusCode: 429,
    delayMs: 2000,
    responseBody: '{"error":"Rate limit exceeded (Simulated)"}',
  },
};

const mockLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

// SSE Stream
router.get("/stream/:endpointId", (req, res) => {
  const { endpointId } = req.params;
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  addClient(endpointId, res);
  res.write(`data: ${JSON.stringify({ type: "connected", endpointId })}\n\n`);

  req.on("close", () => removeClient(endpointId, res));
});

// Read Mock Rules
router.get("/endpoints/:endpointId/rules", async (req, res) => {
  const { endpointId } = req.params;
  const rule = isDBConnected()
    ? await MockRule.findOne({ endpointId }).lean()
    : memoryRules[endpointId];
  if (!rule) return res.status(404).json({ error: "No rule configured" });
  res.json({ rule });
});

// Update Mock Rules
router.put("/endpoints/:endpointId/rules", async (req, res) => {
  const { endpointId } = req.params;
  const rule = { endpointId, ...req.body };
  if (isDBConnected()) {
    await MockRule.findOneAndUpdate({ endpointId }, rule, { upsert: true });
  } else {
    memoryRules[endpointId] = rule;
  }
  res.json({ ok: true, rule });
});

// Dynamic Mock & Webhook Receiver
router.all("/mock/:endpointId", mockLimiter, async (req, res) => {
  const { endpointId } = req.params;
  const start = Date.now();

  const rule = isDBConnected()
    ? await MockRule.findOne({ endpointId }).lean()
    : memoryRules[endpointId];

  let statusCode = 200;
  let delayMs = 0;
  let responsePayload = { ok: true, received: true, endpointId };

  if (
    rule &&
    rule.headerKey &&
    req.headers[rule.headerKey.toLowerCase()] === rule.headerValue
  ) {
    statusCode = rule.statusCode || 429;
    delayMs = rule.delayMs || 0;
    try {
      responsePayload = JSON.parse(rule.responseBody);
    } catch {
      responsePayload = { message: rule.responseBody };
    }
  }

  if (delayMs > 0) {
    await new Promise((r) => setTimeout(r, Math.min(delayMs, 10000)));
  }

  const latencyMs = Date.now() - start;
  const logEntry = {
    id: `wh-${Date.now()}`,
    endpointId,
    timestamp: new Date().toTimeString().slice(0, 8),
    method: req.method,
    status: statusCode,
    ip: req.ip || "127.0.0.1",
    latencyMs,
    headers: req.headers,
    query: req.query,
    body: req.body,
  };

  if (isDBConnected()) {
    await RequestLog.create({ ...logEntry, statusCode });
  } else {
    if (!memoryLogs[endpointId]) memoryLogs[endpointId] = [];
    memoryLogs[endpointId].unshift(logEntry);
  }

  broadcastSSE(endpointId, { type: "request", event: logEntry });
  res.status(statusCode).json(responsePayload);
});

module.exports = router;
