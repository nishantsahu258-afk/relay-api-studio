const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { connectDB, isDBConnected } = require("./config/db");
const authRoutes = require("./routes/auth");
const workspaceRoutes = require("./routes/workspaces");
const endpointRoutes = require("./routes/endpoints");
const proxyRoutes = require("./routes/proxy");
const mockRoutes = require("./routes/mock");
const MockEndpoint = require("./models/MockEndpoint");
const memory = require("./store/memory");
const { optionalAuth } = require("./middleware/auth");

const app = express();
const PORT = process.env.PORT || 5000;
const isProd = process.env.NODE_ENV === "production";

app.disable("x-powered-by");

const configuredOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

function originAllowed(origin) {
  if (!origin) return true; // curl / server-to-server
  if (configuredOrigins.includes(origin)) return true;
  // Local development stays frictionless; production requires an allowlist.
  if (!isProd && configuredOrigins.length === 0) return true;
  return false;
}

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      callback(null, originAllowed(origin));
    },
  })
);

app.use(express.json({ limit: "4mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Decode a bearer token when present. Individual routes decide whether auth is
// required, so mock endpoints and the proxy stay usable (rate-limited) publicly.
app.use(optionalAuth);

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    service: "relay-backend",
    persistence: isDBConnected() ? "mongodb" : "memory",
    uptime: Math.round(process.uptime()),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/workspaces", workspaceRoutes);
app.use("/api/endpoints", endpointRoutes);
app.use("/api/proxy", proxyRoutes);
app.use("/api", mockRoutes);

// JSON 404 for unknown API routes.
app.use("/api", (req, res) => {
  res.status(404).json({ error: "API route not found", path: req.originalUrl });
});

// Central error handler.
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  const status = Number(error?.status) || 500;
  if (status >= 500) console.error("[relay]", error);
  res.status(status).json({
    error:
      status >= 500 && isProd
        ? "Internal server error"
        : error?.message || "Request failed",
  });
});

async function ensureDemoEndpoint() {
  if (!isDBConnected()) {
    // The in-memory store seeds the demo endpoint at module load.
    return;
  }
  await MockEndpoint.updateOne(
    { endpointId: memory.DEMO_ENDPOINT_ID },
    {
      $setOnInsert: {
        userId: null,
        endpointId: memory.DEMO_ENDPOINT_ID,
        name: "Demo ingress",
        isDemo: true,
        rules: [
          {
            id: memory.id("rule"),
            headerKey: "x-mock-mode",
            headerValue: "rate-limit",
            statusCode: 429,
            delayMs: 2000,
            responseBody: JSON.stringify({
              error: "Rate limit exceeded (Simulated)",
            }),
            enabled: true,
          },
        ],
      },
    },
    { upsert: true }
  );
}

async function start() {
  await connectDB();
  await ensureDemoEndpoint();
  app.listen(PORT, () => {
    console.log(`Relay Backend running on http://localhost:${PORT}`);
    console.log(`Persistence: ${isDBConnected() ? "MongoDB" : "in-memory"}`);
  });
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start Relay backend", error);
    process.exit(1);
  });
}

module.exports = { app, start };
