const crypto = require("crypto");

/**
 * In-memory fallback store.
 *
 * The app is usable without a local MongoDB instance. In that mode all
 * workspaces, users, mock endpoints and request logs live in this module for
 * the lifetime of the process. The same module is used by the test suite so
 * tests do not need a database.
 */

const usersByEmail = new Map();
const usersById = new Map();
const workspaces = new Map();
const endpoints = new Map();
const logs = new Map();
const MAX_LOGS_PER_ENDPOINT = 500;

const DEMO_ENDPOINT_ID = "ep_9x2k1";

function id(prefix) {
  if (prefix === "ep") {
    return `ep_${crypto.randomBytes(4).toString("hex")}`;
  }
  return `${prefix}_${crypto.randomUUID()}`;
}

function seedDemoEndpoint() {
  if (endpoints.has(DEMO_ENDPOINT_ID)) return;
  endpoints.set(DEMO_ENDPOINT_ID, {
    _id: id("mep"),
    userId: null,
    endpointId: DEMO_ENDPOINT_ID,
    name: "Demo ingress",
    isDemo: true,
    rules: [
      {
        id: id("rule"),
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
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

seedDemoEndpoint();

function reset() {
  usersByEmail.clear();
  usersById.clear();
  workspaces.clear();
  endpoints.clear();
  logs.clear();
  seedDemoEndpoint();
}

function addLog(endpointId, entry) {
  if (!logs.has(endpointId)) logs.set(endpointId, []);
  const list = logs.get(endpointId);
  list.unshift(entry);
  if (list.length > MAX_LOGS_PER_ENDPOINT) list.length = MAX_LOGS_PER_ENDPOINT;
}

module.exports = {
  DEMO_ENDPOINT_ID,
  usersByEmail,
  usersById,
  workspaces,
  endpoints,
  logs,
  id,
  reset,
  addLog,
};
