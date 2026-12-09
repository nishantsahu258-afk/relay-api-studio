const sseClients = {};

function addClient(endpointId, res) {
  if (!sseClients[endpointId]) sseClients[endpointId] = [];
  sseClients[endpointId].push(res);
}

function removeClient(endpointId, res) {
  sseClients[endpointId] = (sseClients[endpointId] || []).filter(
    (client) => client !== res
  );
}

function broadcastSSE(endpointId, payload) {
  const clients = sseClients[endpointId] || [];
  clients.forEach((client) => {
    client.write(`data: ${JSON.stringify(payload)}\n\n`);
  });
}

module.exports = { addClient, removeClient, broadcastSSE };
