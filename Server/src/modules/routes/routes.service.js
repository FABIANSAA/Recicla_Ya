const { pool } = require('../../db/pool');
const wsHub = require('../../ws/wsHub');

async function listarRutas() {
  const { rows } = await pool.query(`
    SELECT r.id,
           r.nombre,
           r.zona,
           r.gestor_id AS "gestorId",
           r.codigo_vehiculo AS "codigoVehiculo",
           r.estado,
           r.paradas,
           r.latitud_actual AS "latitudActual",
           r.longitud_actual AS "longitudActual",
           u.nombre AS "nombreGestor",
           (SELECT COUNT(*)::int FROM solicitudes_recoleccion s WHERE s.ruta_id = r.id) AS "solicitudesAsignadas"
    FROM rutas_recoleccion r
    LEFT JOIN usuarios u ON r.gestor_id = u.id
    ORDER BY r.actualizado_en DESC
  `);
  return rows;
}

async function crearRuta({ nombre, zona, gestorId, codigoVehiculo, paradas = [] }) {
  if (!nombre || !zona || !codigoVehiculo) {
    const err = new Error('Nombre, zona y código del vehículo son obligatorios.');
    err.statusCode = 400;
    throw err;
  }
  const paradasDefecto = paradas.length
    ? paradas
    : [
        { etiqueta: 'Patio Operativo', latitud: 3.884, longitud: -77.079 },
        { etiqueta: `${zona} Norte`, latitud: 3.881, longitud: -77.068 },
        { etiqueta: `${zona} Centro`, latitud: 3.877, longitud: -77.061 },
      ];

  const inicio = paradasDefecto[0];
  const { rows } = await pool.query(
    `INSERT INTO rutas_recoleccion
       (nombre, zona, gestor_id, codigo_vehiculo, estado, paradas, latitud_actual, longitud_actual)
     VALUES ($1, $2, $3, $4, 'activa', $5::jsonb, $6, $7)
     RETURNING id,
               nombre,
               zona,
               gestor_id AS "gestorId",
               codigo_vehiculo AS "codigoVehiculo",
               estado,
               paradas,
               latitud_actual AS "latitudActual",
               longitud_actual AS "longitudActual"`,
    [
      nombre,
      zona,
      gestorId || null,
      codigoVehiculo,
      JSON.stringify(paradasDefecto),
      inicio.latitud,
      inicio.longitud,
    ]
  );

  const ruta = rows[0];
  await pool.query(
    `UPDATE solicitudes_recoleccion
     SET ruta_id = $1, gestor_id = $2, latitud_vivo = $3, longitud_vivo = $4, actualizado_en = NOW()
     WHERE zona = $5 AND estado IN ('pendiente', 'en_proceso')`,
    [ruta.id, gestorId || null, inicio.latitud, inicio.longitud, zona]
  );

  wsHub.broadcastToUsers([ruta.gestorId], { type: 'route:assigned', payload: ruta });
  return ruta;
}

module.exports = { listarRutas, crearRuta };