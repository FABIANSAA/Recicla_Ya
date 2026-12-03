const { pool } = require('../../db/pool');
const wsHub = require('../../ws/wsHub');

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esUuid = (v) => UUID_RE.test(String(v || ''));

// Un gestor solo reporta la ubicación de lo suyo; null = sin restricción (administrador)
const gestorRequerido = (usuario) => (usuario.rol === 'administrador' ? null : usuario.id);

const mensajeUbicacion = (routeId, pickupId, latitud, longitud) => ({
  type: 'location:update',
  payload: { routeId, pickupId, lat: latitud, lng: longitud, sentAt: new Date().toISOString() },
});

async function actualizarUbicacionVehiculo({ rutaId, latitud, longitud, usuario }) {
  if (!esUuid(rutaId)) return null;

  const { rows } = await pool.query(
    `UPDATE rutas_recoleccion
     SET latitud_actual = $1, longitud_actual = $2, estado = 'activa', actualizado_en = NOW()
     WHERE id = $3 AND ($4::uuid IS NULL OR gestor_id = $4::uuid)
     RETURNING codigo_vehiculo AS "codigoVehiculo"`,
    [latitud, longitud, rutaId, gestorRequerido(usuario)]
  );
  if (!rows.length) return null;

  await pool.query(
    `UPDATE solicitudes_recoleccion
     SET latitud_vivo = $1, longitud_vivo = $2, actualizado_en = NOW()
     WHERE ruta_id = $3 AND estado = 'en_proceso'`,
    [latitud, longitud, rutaId]
  );

  wsHub.broadcastToRoute(rutaId, mensajeUbicacion(rutaId, null, latitud, longitud));
  return { rutaId, codigoVehiculo: rows[0].codigoVehiculo, latitud, longitud };
}

// El gestor puede no tener ruta: la posición se guarda también en la solicitud que atiende
async function actualizarUbicacionSolicitud({ solicitudId, latitud, longitud, usuario }) {
  if (!esUuid(solicitudId)) return null;

  const { rows } = await pool.query(
    `UPDATE solicitudes_recoleccion
     SET latitud_vivo = $1, longitud_vivo = $2, actualizado_en = NOW()
     WHERE id = $3 AND estado = 'en_proceso' AND ($4::uuid IS NULL OR gestor_id = $4::uuid)
     RETURNING ruta_id`,
    [latitud, longitud, solicitudId, gestorRequerido(usuario)]
  );
  if (!rows.length) return null;

  const rutaId = rows[0].ruta_id;
  wsHub.broadcastToPickup(solicitudId, mensajeUbicacion(rutaId, solicitudId, latitud, longitud));
  return { rutaId, solicitudId, latitud, longitud };
}

// Entrada desde el WebSocket del gestor: { routeId, pickupId, lat, lng }
async function ingestLocationUpdate(payload, usuario) {
  if (usuario.rol === 'ciudadano') return { ok: false, error: 'No puedes reportar ubicaciones.' };

  const latitud = payload?.lat;
  const longitud = payload?.lng;
  if (!Number.isFinite(latitud) || !Number.isFinite(longitud)) {
    return { ok: false, error: 'Latitud y longitud son obligatorias.' };
  }

  const datos = { latitud, longitud, usuario };
  const ruta = await actualizarUbicacionVehiculo({ ...datos, rutaId: payload.routeId });
  const solicitud = await actualizarUbicacionSolicitud({ ...datos, solicitudId: payload.pickupId });
  if (!ruta && !solicitud) {
    return { ok: false, error: 'Ruta o solicitud en proceso no encontrada.' };
  }
  return { ok: true, ...ruta, ...solicitud, recibidoEn: new Date().toISOString() };
}

// Puede seguir una ruta: el administrador, su gestor o un ciudadano con una solicitud abierta en ella
async function puedeSeguirRuta(usuario, rutaId) {
  if (!esUuid(rutaId)) return false;
  if (usuario.rol === 'administrador') return true;
  const { rows } = await pool.query(
    `SELECT 1 FROM rutas_recoleccion WHERE id = $1 AND gestor_id = $2
     UNION ALL
     SELECT 1 FROM solicitudes_recoleccion
     WHERE ruta_id = $1 AND ciudadano_id = $2 AND estado IN ('pendiente', 'en_proceso')
     LIMIT 1`,
    [rutaId, usuario.id]
  );
  return rows.length > 0;
}

module.exports = { actualizarUbicacionVehiculo, ingestLocationUpdate, puedeSeguirRuta };
