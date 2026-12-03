const { WebSocketServer } = require('ws');
const { registerClient, sendJson } = require('./wsHub');
const { ingestLocationUpdate, puedeSeguirRuta } = require('../modules/tracking/tracking.service');
const { obtenerSolicitudPorId, puedeVerSolicitud } = require('../modules/pickups/pickups.service');
const { usuarioDesdeToken } = require('../middlewares/autenticar');
const config = require('../config/env');

const SESION_INVALIDA = 4401;

async function suscribir(meta, { routeId, pickupId } = {}) {
  if (pickupId) {
    const solicitud = await obtenerSolicitudPorId(pickupId);
    if (solicitud && puedeVerSolicitud(meta.usuario, solicitud)) meta.pickupIds.add(pickupId);
  }
  if (routeId && (await puedeSeguirRuta(meta.usuario, routeId))) meta.routeIds.add(routeId);

  sendJson(meta.ws, {
    type: 'ws:subscribed',
    payload: { routeIds: [...meta.routeIds], pickupIds: [...meta.pickupIds] },
  });
}

function initWebSocketServer(httpServer) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const meta = registerClient(ws);
    const token = new URL(req.url, 'http://localhost').searchParams.get('token');

    // Los mensajes que lleguen mientras se valida la sesión esperan a esta promesa
    const sesion = usuarioDesdeToken(token)
      .catch(() => null)
      .then((usuario) => {
        if (!usuario) {
          ws.close(SESION_INVALIDA, 'Sesion invalida');
          return false;
        }
        meta.usuario = usuario;
        sendJson(ws, {
          type: 'ws:connected',
          payload: { trackingIntervalMs: config.wsIntervalMs, connectedAt: meta.connectedAt },
        });
        return true;
      });

    ws.on('message', async (raw) => {
      if (!(await sesion)) return;
      try {
        const { type, payload } = JSON.parse(raw.toString()) || {};

        if (type === 'subscribe') {
          await suscribir(meta, payload);
        } else if (type === 'location:update') {
          const result = await ingestLocationUpdate(payload, meta.usuario);
          sendJson(ws, { type: result.ok ? 'location:ack' : 'ws:error', payload: result });
        } else if (type === 'ping') {
          sendJson(ws, { type: 'pong', payload: { at: new Date().toISOString() } });
        }
      } catch (err) {
        console.error('[WS]', err.message);
        sendJson(ws, { type: 'ws:error', payload: { error: 'No se pudo procesar el mensaje.' } });
      }
    });
  });

  return wss;
}

module.exports = initWebSocketServer;
