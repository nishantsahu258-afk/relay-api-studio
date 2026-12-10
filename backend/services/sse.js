/**
 * Minimal SSE hub with keep-alive heartbeats and a per-endpoint client cap.
 */

const clients = new Map(); // endpointId -> Set<res>
const MAX_CLIENTS_PER_ENDPOINT = 50;

function addClient(endpointId, res) {
  if (!clients.has(endpointId)) clients.set(endpointId, new Set());
  const bucket = clients.get(endpointId);
  if (bucket.size >= MAX_CLIENTS_PER_ENDPOINT) return false;
  bucket.add(res);
  return true;
}

function removeClient(endpointId, res) {
  const bucket = clients.get(endpointId);
  if (!bucket) return;
  bucket.delete(res);
  if (bucket.size === 0) clients.delete(endpointId);
}

function broadcastSSE(endpointId, payload) {
  const bucket = clients.get(endpointId);
  if (!bucket) return;
  const frame = `data: ${JSON.stringify(payload)}\n\n`;
  bucket.forEach((client) => {
    try {
      client.write(frame);
    } catch {
      bucket.delete(client);
    }
  });
  if (bucket.size === 0) clients.delete(endpointId);
}

// Heartbeat keeps proxies from closing idle streams.
const heartbeat = setInterval(() => {
  clients.forEach((bucket, endpointId) => {
    bucket.forEach((client) => {
      try {
        client.write(": ping\n\n");
      } catch {
        bucket.delete(client);
      }
    });
    if (bucket.size === 0) clients.delete(endpointId);
  });
}, 20000);
if (typeof heartbeat.unref === "function") heartbeat.unref();

module.exports = { addClient, removeClient, broadcastSSE };
