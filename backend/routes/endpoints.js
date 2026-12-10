const express = require("express");

const MockEndpoint = require("../models/MockEndpoint");
const { isDBConnected } = require("../config/db");
const memory = require("../store/memory");
const { optionalAuth, requireAuth } = require("../middleware/auth");

const router = express.Router();

const ENDPOINT_ID_RE = /^ep_[a-z0-9]{4,32}$/;

const DEFAULT_RULE = {
  headerKey: "x-mock-mode",
  headerValue: "rate-limit",
  statusCode: 429,
  delayMs: 2000,
  responseBody: JSON.stringify({ error: "Rate limit exceeded (Simulated)" }),
  enabled: true,
};

function clampInt(value, min, max, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function sanitizeRule(rule = {}, id) {
  return {
    id: String(rule.id || id || memory.id("rule")),
    headerKey: String(rule.headerKey ?? "").slice(0, 200),
    headerValue: String(rule.headerValue ?? "").slice(0, 2000),
    statusCode: clampInt(rule.statusCode, 100, 599, 429),
    delayMs: clampInt(rule.delayMs, 0, 60000, 0),
    responseBody: String(rule.responseBody ?? "").slice(0, 100000),
    enabled: rule.enabled !== false,
  };
}

function sanitizeRules(value) {
  if (!Array.isArray(value)) return null;
  return value.slice(0, 20).map((rule) => sanitizeRule(rule));
}

function serialize(endpoint) {
  if (!endpoint) return null;
  const plain =
    typeof endpoint.toObject === "function" ? endpoint.toObject() : endpoint;
  return {
    id: String(plain._id || plain.id),
    endpointId: plain.endpointId,
    name: plain.name || "Ingress",
    isDemo: Boolean(plain.isDemo),
    rules: plain.rules || [],
    createdAt: plain.createdAt || null,
    updatedAt: plain.updatedAt || null,
  };
}

async function findEndpoint(endpointId) {
  if (isDBConnected()) {
    return MockEndpoint.findOne({ endpointId }).lean();
  }
  return memory.endpoints.get(endpointId) || null;
}

function canEdit(endpoint, req) {
  if (!endpoint) return false;
  // The seeded demo endpoint is intentionally writable so the offline demo
  // session keeps working. It never touches a real user's data.
  if (!endpoint.userId) return true;
  return Boolean(req.user?.sub) && String(endpoint.userId) === String(req.user.sub);
}

router.get("/", optionalAuth, async (req, res, next) => {
  try {
    let rows;
    if (isDBConnected()) {
      const filter = req.user?.sub
        ? { $or: [{ userId: req.user.sub }, { userId: null }] }
        : { userId: null };
      rows = await MockEndpoint.find(filter).sort({ createdAt: 1 }).lean();
    } else {
      rows = [...memory.endpoints.values()].filter(
        (endpoint) =>
          !endpoint.userId ||
          String(endpoint.userId) === String(req.user?.sub || "")
      );
    }
    res.json({ endpoints: rows.map(serialize) });
  } catch (error) {
    next(error);
  }
});

router.post("/", requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body?.name || "New ingress").slice(0, 120);
    let endpointId = String(req.body?.endpointId || "").trim().toLowerCase();
    if (!endpointId) {
      endpointId = memory.id("ep");
    }
    if (!ENDPOINT_ID_RE.test(endpointId)) {
      return res
        .status(400)
        .json({ error: "Endpoint id must look like ep_ab12cd34" });
    }

    const existing = await findEndpoint(endpointId);
    if (existing) {
      return res.status(409).json({ error: "That endpoint id is already in use" });
    }

    const rules =
      sanitizeRules(req.body?.rules) ??
      [sanitizeRule({ ...DEFAULT_RULE, id: undefined })];

    if (isDBConnected()) {
      const endpoint = await MockEndpoint.create({
        userId: req.user.sub,
        endpointId,
        name,
        rules,
      });
      return res.status(201).json({ endpoint: serialize(endpoint) });
    }

    const endpoint = {
      _id: memory.id("mep"),
      userId: String(req.user.sub),
      endpointId,
      name,
      isDemo: false,
      rules,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    memory.endpoints.set(endpointId, endpoint);
    res.status(201).json({ endpoint: serialize(endpoint) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: "That endpoint id is already in use" });
    }
    next(error);
  }
});

router.get("/:endpointId", optionalAuth, async (req, res, next) => {
  try {
    const endpoint = await findEndpoint(req.params.endpointId);
    if (!endpoint) return res.status(404).json({ error: "Mock endpoint not found" });
    res.json({ endpoint: serialize(endpoint) });
  } catch (error) {
    next(error);
  }
});

router.put("/:endpointId", optionalAuth, async (req, res, next) => {
  try {
    const endpoint = await findEndpoint(req.params.endpointId);
    if (!endpoint) return res.status(404).json({ error: "Mock endpoint not found" });
    if (!canEdit(endpoint, req)) {
      return res.status(403).json({ error: "You cannot edit this endpoint" });
    }

    const patch = {};
    if (typeof req.body?.name === "string") {
      patch.name = req.body.name.slice(0, 120) || "Ingress";
    }
    if (Array.isArray(req.body?.rules)) {
      const rules = sanitizeRules(req.body.rules);
      if (!rules) return res.status(400).json({ error: "Invalid rules payload" });
      patch.rules = rules;
    }

    if (isDBConnected()) {
      const updated = await MockEndpoint.findOneAndUpdate(
        { endpointId: req.params.endpointId },
        { $set: patch },
        { new: true }
      ).lean();
      return res.json({ endpoint: serialize(updated) });
    }

    Object.assign(endpoint, patch, { updatedAt: new Date().toISOString() });
    memory.endpoints.set(req.params.endpointId, endpoint);
    res.json({ endpoint: serialize(endpoint) });
  } catch (error) {
    next(error);
  }
});

router.delete("/:endpointId", requireAuth, async (req, res, next) => {
  try {
    const endpoint = await findEndpoint(req.params.endpointId);
    if (!endpoint) return res.status(404).json({ error: "Mock endpoint not found" });
    if (!endpoint.userId || String(endpoint.userId) !== String(req.user.sub)) {
      return res.status(403).json({ error: "You cannot delete this endpoint" });
    }

    if (isDBConnected()) {
      await MockEndpoint.deleteOne({ endpointId: req.params.endpointId });
    } else {
      memory.endpoints.delete(req.params.endpointId);
    }
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

// ---------------------------------------------------------------- legacy rules
// Kept for backwards compatibility with the first frontend build. New clients
// should use the endpoint resource above.

router.get("/:endpointId/rules", optionalAuth, async (req, res, next) => {
  try {
    const endpoint = await findEndpoint(req.params.endpointId);
    if (!endpoint) return res.status(404).json({ error: "Mock endpoint not found" });
    const rule = endpoint.rules?.[0] || { ...DEFAULT_RULE, endpointId: endpoint.endpointId };
    res.json({ rule });
  } catch (error) {
    next(error);
  }
});

router.put("/:endpointId/rules", optionalAuth, async (req, res, next) => {
  try {
    const endpoint = await findEndpoint(req.params.endpointId);
    if (!endpoint) return res.status(404).json({ error: "Mock endpoint not found" });
    if (!canEdit(endpoint, req)) {
      return res.status(403).json({ error: "You cannot edit this endpoint" });
    }

    const rules = Array.isArray(endpoint.rules) ? [...endpoint.rules] : [];
    rules[0] = sanitizeRule(req.body, rules[0]?.id);

    if (isDBConnected()) {
      const updated = await MockEndpoint.findOneAndUpdate(
        { endpointId: req.params.endpointId },
        { $set: { rules } },
        { new: true }
      ).lean();
      return res.json({ ok: true, rule: updated.rules[0] });
    }

    endpoint.rules = rules;
    endpoint.updatedAt = new Date().toISOString();
    memory.endpoints.set(req.params.endpointId, endpoint);
    res.json({ ok: true, rule: rules[0] });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
