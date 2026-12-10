const express = require("express");

const Workspace = require("../models/Workspace");
const { isDBConnected } = require("../config/db");
const memory = require("../store/memory");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

const MAX_COLLECTIONS = 200;
const MAX_REQUESTS = 1000;
const MAX_FOLDERS = 500;

function toPlain(doc) {
  if (!doc) return null;
  return typeof doc.toObject === "function" ? doc.toObject() : doc;
}

function serialize(doc) {
  const plain = toPlain(doc);
  if (!plain) return null;
  return {
    id: String(plain._id || plain.id),
    name: plain.name,
    description: plain.description || "",
    isDefault: Boolean(plain.isDefault),
    activeEnvironmentId: plain.activeEnvironmentId || "",
    collections: plain.collections || [],
    environments: plain.environments || [],
    updatedAt: plain.updatedAt || null,
    createdAt: plain.createdAt || null,
  };
}

function sanitizeSnapshot(body = {}) {
  const collections = Array.isArray(body.collections)
    ? body.collections.slice(0, MAX_COLLECTIONS).map((collection) => ({
        id: String(collection.id || memory.id("col")),
        name: String(collection.name || "Untitled Collection").slice(0, 200),
        description: String(collection.description || "").slice(0, 1000),
        open: Boolean(collection.open),
        updatedAt: Number(collection.updatedAt) || Date.now(),
        folders: Array.isArray(collection.folders)
          ? collection.folders.slice(0, MAX_FOLDERS).map((folder) => ({
              id: String(folder.id || memory.id("fld")),
              name: String(folder.name || "New folder").slice(0, 200),
              parentId: folder.parentId ? String(folder.parentId) : null,
              open: folder.open !== false,
            }))
          : [],
        requests: Array.isArray(collection.requests)
          ? collection.requests.slice(0, MAX_REQUESTS).map((request) => ({
              id: String(request.id || memory.id("req")),
              folderId: request.folderId ? String(request.folderId) : null,
              name: String(request.name || "Untitled Request").slice(0, 200),
              description: String(request.description || "").slice(0, 2000),
              method: String(request.method || "GET").toUpperCase(),
              url: String(request.url || "").slice(0, 4000),
              headers: Array.isArray(request.headers)
                ? request.headers.slice(0, 100).map((header) => ({
                    key: String(header.key || "").slice(0, 200),
                    value: String(header.value || "").slice(0, 8000),
                    enabled: header.enabled !== false,
                  }))
                : [],
              body: String(request.body || "").slice(0, 200000),
              bodyType: ["json", "text", "none"].includes(request.bodyType)
                ? request.bodyType
                : "none",
              auth:
                request.auth && typeof request.auth === "object"
                  ? request.auth
                  : undefined,
            }))
          : [],
      }))
    : [];

  const environments = Array.isArray(body.environments)
    ? body.environments.slice(0, 50).map((env) => ({
        id: String(env.id || memory.id("env")),
        name: String(env.name || "New Environment").slice(0, 120),
        color: String(env.color || "#8bd39a").slice(0, 32),
        variables: Array.isArray(env.variables)
          ? env.variables.slice(0, 200).map((variable) => ({
              id: String(variable.id || memory.id("var")),
              key: String(variable.key || "").slice(0, 200),
              value: String(variable.value || "").slice(0, 20000),
              secret: Boolean(variable.secret),
              enabled: variable.enabled !== false,
              description: String(variable.description || "").slice(0, 500),
            }))
          : [],
      }))
    : [];

  return {
    collections,
    environments,
    activeEnvironmentId: String(body.activeEnvironmentId || ""),
  };
}

router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    if (isDBConnected()) {
      const rows = await Workspace.find({ userId: req.user.sub })
        .sort({ updatedAt: -1 })
        .lean();
      return res.json({ workspaces: rows.map(serialize) });
    }
    const rows = [...memory.workspaces.values()]
      .filter((workspace) => String(workspace.userId) === String(req.user.sub))
      .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    res.json({ workspaces: rows.map(serialize) });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const name = String(req.body?.name || "My Workspace").trim().slice(0, 120);
    const description = String(req.body?.description || "").slice(0, 500);
    const snapshot = sanitizeSnapshot(req.body);

    if (isDBConnected()) {
      const count = await Workspace.countDocuments({ userId: req.user.sub });
      const workspace = await Workspace.create({
        userId: req.user.sub,
        name: name || "My Workspace",
        description,
        isDefault: count === 0,
        ...snapshot,
      });
      return res.status(201).json({ workspace: serialize(workspace) });
    }

    const owned = [...memory.workspaces.values()].filter(
      (workspace) => String(workspace.userId) === String(req.user.sub)
    );
    const workspace = {
      _id: memory.id("ws"),
      userId: String(req.user.sub),
      name: name || "My Workspace",
      description,
      isDefault: owned.length === 0,
      ...snapshot,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    memory.workspaces.set(String(workspace._id), workspace);
    res.status(201).json({ workspace: serialize(workspace) });
  } catch (error) {
    next(error);
  }
});

router.get("/:id", async (req, res, next) => {
  try {
    if (isDBConnected()) {
      const workspace = await Workspace.findOne({
        _id: req.params.id,
        userId: req.user.sub,
      }).lean();
      if (!workspace) return res.status(404).json({ error: "Workspace not found" });
      return res.json({ workspace: serialize(workspace) });
    }
    const workspace = memory.workspaces.get(String(req.params.id));
    if (!workspace || String(workspace.userId) !== String(req.user.sub)) {
      return res.status(404).json({ error: "Workspace not found" });
    }
    res.json({ workspace: serialize(workspace) });
  } catch (error) {
    next(error);
  }
});

router.put("/:id", async (req, res, next) => {
  try {
    const patch = {};
    if (typeof req.body?.name === "string") {
      patch.name = req.body.name.trim().slice(0, 120) || "My Workspace";
    }
    if (typeof req.body?.description === "string") {
      patch.description = req.body.description.slice(0, 500);
    }
    if (Array.isArray(req.body?.collections) || Array.isArray(req.body?.environments)) {
      Object.assign(patch, sanitizeSnapshot(req.body));
    }

    if (isDBConnected()) {
      const workspace = await Workspace.findOneAndUpdate(
        { _id: req.params.id, userId: req.user.sub },
        { $set: patch },
        { new: true, runValidators: true }
      ).lean();
      if (!workspace) return res.status(404).json({ error: "Workspace not found" });
      return res.json({ workspace: serialize(workspace) });
    }

    const workspace = memory.workspaces.get(String(req.params.id));
    if (!workspace || String(workspace.userId) !== String(req.user.sub)) {
      return res.status(404).json({ error: "Workspace not found" });
    }
    Object.assign(workspace, patch, { updatedAt: new Date().toISOString() });
    res.json({ workspace: serialize(workspace) });
  } catch (error) {
    next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    if (isDBConnected()) {
      const result = await Workspace.deleteOne({
        _id: req.params.id,
        userId: req.user.sub,
      });
      if (!result.deletedCount) {
        return res.status(404).json({ error: "Workspace not found" });
      }
      return res.json({ ok: true });
    }
    const workspace = memory.workspaces.get(String(req.params.id));
    if (!workspace || String(workspace.userId) !== String(req.user.sub)) {
      return res.status(404).json({ error: "Workspace not found" });
    }
    memory.workspaces.delete(String(req.params.id));
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
