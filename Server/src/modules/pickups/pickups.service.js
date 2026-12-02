const { pool } = require('../../db/pool');
const wsHub = require('../../ws/wsHub');

const ETIQUETAS = {
  reciclable: 'Reciclable',
  organico: 'Orgánico',
  no_aprovechable: 'No aprovechable',
};

const ESTADOS_VALIDOS = ['pendiente', 'en_proceso', 'atendida', 'cancelada'];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CIUDADANO_DEMO = '11111111-1111-1111-1111-111111111111';

function errorHttp(statusCode, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function mapearSolicitud(s) {
  return {
    id: s.id,
    codigo: s.codigo,
    ciudadanoId: s.ciudadano_id,
    nombreCiudadano: s.nombre_ciudadano || 'Ciudadano',
    rutaId: s.ruta_id,
    nombreRuta: s.nombre_ruta || null,
    codigoVehiculo: s.codigo_vehiculo || null,
    tipoResiduo: s.tipo_residuo,
    etiquetaResiduo: ETIQUETAS[s.tipo_residuo] || s.tipo_residuo,
    zona: s.zona,
    direccion: s.direccion,
    referencia: s.referencia,
    fechaPreferida: s.fecha_preferida,
    franjaHoraria: s.franja_horaria,
    observaciones: s.observaciones,
    estado: s.estado,
    latitud: s.latitud != null ? Number(s.latitud) : null,
    longitud: s.longitud != null ? Number(s.longitud) : null,
    ubicacionVivo:
      s.latitud_vivo != null && s.longitud_vivo != null
        ? { latitud: Number(s.latitud_vivo), longitud: Number(s.longitud_vivo) }
        : null,
    creadoEn: s.creado_en,
  };
}

const SELECT_BASE = `
  SELECT s.*,
         c.nombre AS nombre_ciudadano,
         r.nombre AS nombre_ruta,
         r.codigo_vehiculo
  FROM solicitudes_recoleccion s
  LEFT JOIN usuarios c ON s.ciudadano_id = c.id
  LEFT JOIN rutas_recoleccion r ON s.ruta_id = r.id`;

async function listarSolicitudes({ estado = 'todas', ciudadanoId } = {}) {
  const params = [];
  const condiciones = [];
  if (estado && estado !== 'todas') {
    params.push(estado);
    condiciones.push(`s.estado = $${params.length}`);
  }
  if (ciudadanoId && UUID_RE.test(ciudadanoId)) {
    params.push(ciudadanoId);
    condiciones.push(`s.ciudadano_id = $${params.length}`);
  }
  const where = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : '';

  const { rows } = await pool.query(`${SELECT_BASE} ${where} ORDER BY s.creado_en DESC`, params);
  return rows.map(mapearSolicitud);
}

async function obtenerSolicitudPorId(id) {
  if (!UUID_RE.test(String(id))) return null;
  const { rows } = await pool.query(`${SELECT_BASE} WHERE s.id = $1`, [id]);
  return rows.length ? mapearSolicitud(rows[0]) : null;
}

function validarDatosCreacion(datos) {
  if (!datos || typeof datos !== 'object') throw errorHttp(400, 'Datos de la solicitud vacíos.');
  if (!ETIQUETAS[datos.tipoResiduo]) {
    throw errorHttp(400, 'Tipo de residuo inválido. Usa: reciclable, organico o no_aprovechable.');
  }
  if (!String(datos.direccion || '').trim()) {
    throw errorHttp(400, 'La dirección de recolección es obligatoria.');
  }
}

async function crearSolicitud(datos) {
  validarDatosCreacion(datos);

  const ciudadanoId = UUID_RE.test(String(datos.ciudadanoId || '')) ? datos.ciudadanoId : CIUDADANO_DEMO;

  // Si no llega zona, se usa la registrada para el ciudadano
  let zona = String(datos.zona || '').trim();
  if (!zona) {
    const u = await pool.query('SELECT zona FROM usuarios WHERE id = $1', [ciudadanoId]);
    zona = u.rows[0]?.zona || 'Zona Centro';
  }

  const rutaRes = await pool.query(
    "SELECT id, gestor_id, latitud_actual, longitud_actual FROM rutas_recoleccion WHERE zona = $1 AND estado = 'activa' LIMIT 1",
    [zona]
  );
  const rutaActiva = rutaRes.rows[0] || null;

  const fechaPreferida = datos.fechaPreferida || new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD local
  const franjaHoraria = datos.franjaHoraria || 'Cualquier hora';

  // El código es aleatorio y UNIQUE: se reintenta si choca con uno existente
  let fila = null;
  for (let intento = 0; intento < 5 && !fila; intento++) {
    const codigo = `RCY-${Math.floor(1000 + Math.random() * 9000)}`;
    try {
      const { rows } = await pool.query(
        `INSERT INTO solicitudes_recoleccion
           (codigo, ciudadano_id, ruta_id, gestor_id, tipo_residuo, zona, direccion,
            referencia, fecha_preferida, franja_horaria, observaciones, estado, latitud_vivo, longitud_vivo)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pendiente', $12, $13)
         RETURNING id`,
        [
          codigo,
          ciudadanoId,
          rutaActiva?.id || null,
          rutaActiva?.gestor_id || null,
          datos.tipoResiduo,
          zona,
          String(datos.direccion).trim(),
          datos.referencia || '',
          fechaPreferida,
          franjaHoraria,
          datos.observaciones || '',
          rutaActiva?.latitud_actual ?? null,
          rutaActiva?.longitud_actual ?? null,
        ]
      );
      fila = rows[0];
    } catch (err) {
      if (err.code !== '23505' || !String(err.constraint || '').includes('codigo')) throw err;
    }
  }
  if (!fila) throw errorHttp(500, 'No se pudo generar un código único para la solicitud.');

  const creada = await obtenerSolicitudPorId(fila.id);
  wsHub.broadcastToAll({ type: 'pickup:created', payload: { pickupId: creada.id, solicitud: creada } });
  return creada;
}

async function actualizarEstadoSolicitud(id, { estado, ubicacionVivo } = {}) {
  if (!UUID_RE.test(String(id))) return null;
  if (estado && !ESTADOS_VALIDOS.includes(estado)) {
    throw errorHttp(400, `Estado inválido. Usa: ${ESTADOS_VALIDOS.join(', ')}.`);
  }
  const { rows } = await pool.query(
    `UPDATE solicitudes_recoleccion
     SET estado = COALESCE($1, estado),
         latitud_vivo = COALESCE($2, latitud_vivo),
         longitud_vivo = COALESCE($3, longitud_vivo),
         actualizado_en = NOW()
     WHERE id = $4 RETURNING id`,
    [estado || null, ubicacionVivo?.latitud ?? null, ubicacionVivo?.longitud ?? null, id]
  );
  if (!rows.length) return null;
  const actualizada = await obtenerSolicitudPorId(id);
  wsHub.broadcastToAll({
    type: 'pickup:status_changed',
    payload: { pickupId: actualizada.id, estado: actualizada.estado, solicitud: actualizada },
  });
  return actualizada;
}

async function asignarSolicitudARuta(id, { rutaId, gestorId } = {}) {
  if (!UUID_RE.test(String(id))) return null;
  const { rows } = await pool.query(
    `UPDATE solicitudes_recoleccion
     SET ruta_id = $1, gestor_id = $2, actualizado_en = NOW()
     WHERE id = $3 RETURNING id`,
    [rutaId || null, gestorId || null, id]
  );
  if (!rows.length) return null;
  const actualizada = await obtenerSolicitudPorId(id);
  wsHub.broadcastToAll({
    type: 'pickup:status_changed',
    payload: { pickupId: actualizada.id, estado: actualizada.estado, solicitud: actualizada },
  });
  return actualizada;
}

module.exports = {
  listarSolicitudes,
  obtenerSolicitudPorId,
  crearSolicitud,
  actualizarEstadoSolicitud,
  asignarSolicitudARuta,
};
