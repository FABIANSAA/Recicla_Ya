const { pool } = require('../../db/pool');
const wsHub = require('../../ws/wsHub');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function actualizarUbicacionVehiculo({ rutaId, latitud, longitud, solicitudId = null }) {
  if (!UUID_RE.test(String(rutaId))) return null;

  const { rows } = await pool.query(
    `UPDATE rutas_recoleccion
     SET latitud_actual = $1, longitud_actual = $2, estado = 'activa', actualizado_en = NOW()
     WHERE id = $3
     RETURNING id, nombre, zona, codigo_vehiculo AS "codigoVehiculo",
               latitud_actual AS "latitudActual", longitud_actual AS "longitudActual"`,
    [latitud, longitud, rutaId]
  );

  if (!rows.length) return null;

  await pool.query(
    `UPDATE solicitudes_recoleccion
     SET latitud_vivo = $1, longitud_vivo = $2, actualizado_en = NOW()
     WHERE ruta_id = $3 AND estado = 'en_proceso'`,
    [latitud, longitud, rutaId]
  );

  const payload = {
    rutaId,
    codigoVehiculo: rows[0].codigoVehiculo,
    latitud: Number(latitud),
    longitud: Number(longitud),
  };

  // Formato que escuchan los clientes (usePickupSocket)
  const mensaje = {
    type: 'location:update',
    payload: {
      routeId: rutaId,
      pickupId: solicitudId,
      lat: payload.latitud,
      lng: payload.longitud,
      sentAt: new Date().toISOString(),
    },
  };
  wsHub.broadcastToRoute(rutaId, mensaje);
  if (solicitudId) wsHub.broadcastToPickup(solicitudId, mensaje);

  return payload;
}

// Si el gestor no tiene ruta registrada, la posición se guarda directo en la solicitud
// y se avisa a quienes siguen esa solicitud (así el ciudadano igual ve el recorrido)
async function actualizarUbicacionSolicitud({ solicitudId, latitud, longitud }) {
  const { rows } = await pool.query(
    `UPDATE solicitudes_recoleccion
     SET latitud_vivo = $1, longitud_vivo = $2, actualizado_en = NOW()
     WHERE id = $3 AND estado = 'en_proceso'
     RETURNING id, ruta_id`,
    [latitud, longitud, solicitudId]
  );
  if (!rows.length) return null;

  wsHub.broadcastToPickup(solicitudId, {
    type: 'location:update',
    payload: {
      routeId: rows[0].ruta_id,
      pickupId: solicitudId,
      lat: Number(latitud),
      lng: Number(longitud),
      sentAt: new Date().toISOString(),
    },
  });
  return { rutaId: rows[0].ruta_id, solicitudId, latitud: Number(latitud), longitud: Number(longitud) };
}

// Entrada desde el WebSocket del gestor: { routeId, pickupId, lat, lng }
async function ingestLocationUpdate(payload = {}) {
  const lat = Number(payload.lat ?? payload.latitud);
  const lng = Number(payload.lng ?? payload.longitud);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { ok: false, error: 'Latitud y longitud son obligatorias.' };
  }

  const solicitudId = UUID_RE.test(String(payload.pickupId || '')) ? payload.pickupId : null;
  const rutaId = payload.routeId ?? payload.rutaId;

  let ubicacion = null;
  if (UUID_RE.test(String(rutaId || ''))) {
    ubicacion = await actualizarUbicacionVehiculo({ rutaId, latitud: lat, longitud: lng, solicitudId });
  }
  if (!ubicacion && solicitudId) {
    ubicacion = await actualizarUbicacionSolicitud({ solicitudId, latitud: lat, longitud: lng });
  }
  if (!ubicacion) return { ok: false, error: 'Ruta o solicitud en proceso no encontrada.' };

  return { ok: true, ...ubicacion, recibidoEn: new Date().toISOString() };
}

module.exports = { actualizarUbicacionVehiculo, ingestLocationUpdate };
