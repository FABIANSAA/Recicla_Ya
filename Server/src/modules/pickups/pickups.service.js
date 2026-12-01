const { pool } = require('../../db/pool');
const wsHub = require('../../ws/wsHub');

const ETIQUETAS = {
  reciclable: 'Reciclable',
  organico: 'Orgánico',
  no_aprovechable: 'No aprovechable',
};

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
    ubicacionVivo:
      s.latitud_vivo && s.longitud_vivo
        ? { latitud: Number(s.latitud_vivo), longitud: Number(s.longitud_vivo) }
        : null,
    creadoEn: s.creado_en,
  };
}

async function listarSolicitudes({ estado = 'todas' } = {}) {
  const params = [];
  let where = '';
  if (estado && estado !== 'todas') {
    params.push(estado);
    where = 'WHERE s.estado = $1';
  }

  const { rows } = await pool.query(
    `SELECT s.*,
            c.nombre AS nombre_ciudadano,
            r.nombre AS nombre_ruta,
            r.codigo_vehiculo
     FROM solicitudes_recoleccion s
     LEFT JOIN usuarios c ON s.ciudadano_id = c.id
     LEFT JOIN rutas_recoleccion r ON s.ruta_id = r.id
     ${where}
     ORDER BY s.creado_en DESC`,
    params
  );
  return rows.map(mapearSolicitud);
}

async function crearSolicitud(datos) {
  const codigo = `RCY-${Math.floor(1000 + Math.random() * 9000)}`;
  const rutaRes = await pool.query(
    "SELECT id, gestor_id, latitud_actual, longitud_actual FROM rutas_recoleccion WHERE zona = $1 AND estado = 'activa' LIMIT 1",
    [datos.zona]
  );
  const rutaActiva = rutaRes.rows[0] || null;

  const { rows } = await pool.query(
    `INSERT INTO solicitudes_recoleccion
       (codigo, ciudadano_id, ruta_id, gestor_id, tipo_residuo, zona, direccion,
        referencia, fecha_preferida, franja_horaria, observaciones, estado, latitud_vivo, longitud_vivo)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'pendiente', $12, $13)
     RETURNING *`,
    [
      codigo,
      datos.ciudadanoId || '11111111-1111-1111-1111-111111111111',
      rutaActiva?.id || null,
      rutaActiva?.gestor_id || null,
      datos.tipoResiduo,
      datos.zona,
      datos.direccion,
      datos.referencia || '',
      datos.fechaPreferida,
      datos.franjaHoraria,
      datos.observaciones || '',
      rutaActiva?.latitud_actual || 3.8812,
      rutaActiva?.longitud_actual || -77.0715,
    ]
  );

  const creada = mapearSolicitud(rows[0]);
  wsHub.broadcast('solicitud.creada', creada);
  return creada;
}

async function actualizarEstadoSolicitud(id, { estado, ubicacionVivo }) {
  const { rows } = await pool.query(
    `UPDATE solicitudes_recoleccion
     SET estado = COALESCE($1, estado),
         latitud_vivo = COALESCE($2, latitud_vivo),
         longitud_vivo = COALESCE($3, longitud_vivo),
         actualizado_en = NOW()
     WHERE id = $4 RETURNING *`,
    [estado || null, ubicacionVivo?.latitud || null, ubicacionVivo?.longitud || null, id]
  );
  if (!rows.length) return null;
  const actualizada = mapearSolicitud(rows[0]);
  wsHub.broadcast('solicitud.estado_cambiado', actualizada);
  return actualizada;
}

async function asignarSolicitudARuta(id, { rutaId, gestorId }) {
  const { rows } = await pool.query(
    `UPDATE solicitudes_recoleccion
     SET ruta_id = $1, gestor_id = $2, actualizado_en = NOW()
     WHERE id = $3 RETURNING *`,
    [rutaId || null, gestorId || null, id]
  );
  if (!rows.length) return null;
  const actualizada = mapearSolicitud(rows[0]);
  wsHub.broadcast('solicitud.estado_cambiado', actualizada);
  return actualizada;
}

module.exports = {
  listarSolicitudes,
  crearSolicitud,
  actualizarEstadoSolicitud,
  asignarSolicitudARuta,
};