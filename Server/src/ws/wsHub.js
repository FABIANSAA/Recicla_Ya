const { WebSocket } = require('ws');

const clients = new Set();

function registerClient(ws) {
  const meta = {
    ws,
    usuario: null, // se completa al validar el token
    routeIds: new Set(),
    pickupIds: new Set(),
    connectedAt: new Date().toISOString(),
  };
  clients.add(meta);
  ws.on('close', () => clients.delete(meta));
  return meta;
}

function sendJson(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(data));
  }
}

function broadcast(data, filtro) {
  for (const client of clients) {
    if (client.usuario && filtro(client)) sendJson(client.ws, data);
  }
}

// Avisa solo a administradores y a las personas indicadas (ids de usuario)
function broadcastToUsers(userIds, data) {
  broadcast(data, ({ usuario }) => usuario.rol === 'administrador' || userIds.includes(usuario.id));
}

const broadcastToRoute = (routeId, data) => broadcast(data, (c) => c.routeIds.has(routeId));
const broadcastToPickup = (pickupId, data) => broadcast(data, (c) => c.pickupIds.has(pickupId));

module.exports = { registerClient, sendJson, broadcastToUsers, broadcastToRoute, broadcastToPickup };
