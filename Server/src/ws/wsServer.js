const { WebSocketServer } = require('ws');
const { registerClient, sendJson } = require('./wsHub');
const { ingestLocationUpdate } = require('../modules/tracking/tracking.service');
const config = require('../config/env');

function initWebSocketServer(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    const clientMeta = registerClient(ws);

    sendJson(ws, {
      type: 'ws:connected',
      payload: {
        trackingIntervalMs: config.trackingIntervalMs,
        connectedAt: clientMeta.connectedAt,
      },
    });

    ws.on('message', async (raw) => {
      try {
        const message = JSON.parse(raw.toString());
        const { type, payload } = message || {};

        if (type === 'subscribe') {
          if (payload?.routeId) clientMeta.routeIds.add(payload.routeId);
          if (payload?.pickupId) clientMeta.pickupIds.add(payload.pickupId);
          sendJson(ws, {
            type: 'ws:subscribed',
            payload: {
              routeIds: Array.from(clientMeta.routeIds),
              pickupIds: Array.from(clientMeta.pickupIds),
            },
          });
          return;
        }

        if (type === 'location:update') {
          const result = await ingestLocationUpdate(payload);
          sendJson(ws, {
            type: result.ok ? 'location:ack' : 'ws:error',
            payload: result,
          });
          return;
        }

        if (type === 'ping') {
          sendJson(ws, { type: 'pong', payload: { at: new Date().toISOString() } });
        }
      } catch (err) {
        sendJson(ws, {
          type: 'ws:error',
          payload: { error: 'Payload WebSocket inválido' },
        });
      }
    });
  });

  return wss;
}

module.exports = initWebSocketServer;
