const express = require("express");
const rateLimit = require("express-rate-limit");

const RequestLog = require("../models/RequestLog");
const MockEndpoint = require("../models/MockEndpoint");
const { isDBConnected } = require("../config/db");
const memory = require("../store/memory");
const { addClient, removeClient, broadcastSSE } = require("../services/sse");

const router = express.Router();

const MAX_DELAY_MS = 30000;

const mockLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
});

function clampStatus(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return 200;
  return Math.min(599, Math.max(100, parsed));
}

function headerMatches(req, rule) {
  if (!rule?.headerKey) return false;
  const actual = req.get(rule.headerKey);
  if (actual === undefined) return false;
  if (rule.headerValue === "*") return true;
  return String(actual) === String(rule.headerValue);
}

async function findEndpoint(endpointId) {
  if (isDBConnected()) {
    return MockEndpoint.findOne({ endpointId }).lean();
  }
  return memory.endpoints.get(endpointId) || null;
}

// SSE Stream
router.get("/stream/:endpointId", async (req, res, next) => {
  try {
    const { endpointId } = req.params;
    const endpoint = await findEndpoint(endpointId);
    if (!endpoint) {
      return res.status(404).json({ error: "Mock endpoint not found" });
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders();

    const client = addClient(endpointId, res);
    if (!client) {
      return res.status(503).json({ error: "Too many live listeners for this endpoint" });
    }

    res.write(
      `data: ${JSON.stringify({ type: "connected", endpointId })}\n\n`
    );

    req.on("close", () => removeClient(endpointId, res));
  } catch (error) {
    next(error);
  }
});

// Dynamic Mock & Webhook Receiver
router.all("/mock/:endpointId", mockLimiter, async (req, res, next) => {
  try {
    const { endpointId } = req.params;
    const start = Date.now();

    const endpoint = await findEndpoint(endpointId);
    if (!endpoint) {
      return res.status(404).json({ error: "Unknown mock endpoint", endpointId });
    }

    const rules = (endpoint.rules || []).filter((rule) => rule.enabled !== false);
    const matched = rules.find((rule) => headerMatches(req, rule));

    let statusCode = 200;
    let delayMs = 0;
    let responsePayload = { ok: true, received: true, endpointId };

    if (matched) {
      statusCode = clampStatus(matched.statusCode);
      delayMs = Math.min(
        MAX_DELAY_MS,
        Math.max(0, Number(matched.delayMs) || 0)
      );
      try {
        responsePayload = JSON.parse(matched.responseBody);
      } catch {
        responsePayload = { message: matched.responseBody };
      }
    }

    if (delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }

    const latencyMs = Date.now() - start;
    const logEntry = {
      id: `wh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      memory.addLog(endpointId, logEntry);
    }

    broadcastSSE(endpointId, { type: "request", event: logEntry });

    res.status(statusCode).json(responsePayload);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
