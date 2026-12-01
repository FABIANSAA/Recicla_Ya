const { pool } = require('../../db/pool');
const wsHub = require('../../ws/wsHub');

async function actualizarUbicacionVehiculo({ rutaId, latitud, longitud }) {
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

  wsHub.broadcast('vehiculo.ubicacion', payload);
  return payload;
}

module.exports = { actualizarUbicacionVehiculo };