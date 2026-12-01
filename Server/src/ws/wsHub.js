const { WebSocket } = require('ws');

const clients = new Set();

function registerClient(ws) {
  const meta = {
    ws,
    routeIds: new Set(),
    pickupIds: new Set(),
    connectedAt: new Date().toISOString(),
  };
  clients.add(meta);

  ws.on('close', () => {
    clients.delete(meta);
  });

  return meta;
}

function sendJson(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function broadcastToAll(data) {
  for (const client of clients) {
    sendJson(client.ws, data);
  }
}

function broadcastToRoute(routeId, data) {
  for (const client of clients) {
    if (client.routeIds.has(routeId)) {
      sendJson(client.ws, data);
    }
  }
}

function broadcastToPickup(pickupId, data) {
  for (const client of clients) {
    if (client.pickupIds.has(pickupId)) {
      sendJson(client.ws, data);
    }
  }
}

module.exports = {
  registerClient,
  sendJson,
  broadcastToAll,
  broadcastToRoute,
  broadcastToPickup,
};
