const express = require('express');
const { pool } = require('../../db/pool');

const router = express.Router();

// Resumen general de métricas desde PostgreSQL
router.get('/resumen', async (_req, res, next) => {
  try {
    const [totalRes, atendidasRes, procesoRes, pendientesRes, centrosRes, rutasRes] =
      await Promise.all([
        pool.query('SELECT COUNT(*)::int AS total FROM solicitudes_recoleccion'),
        pool.query(
          "SELECT COUNT(*)::int AS atendidas FROM solicitudes_recoleccion WHERE estado = 'atendida'"
        ),
        pool.query(
          "SELECT COUNT(*)::int AS en_proceso FROM solicitudes_recoleccion WHERE estado = 'en_proceso'"
        ),
        pool.query(
          "SELECT COUNT(*)::int AS pendientes FROM solicitudes_recoleccion WHERE estado = 'pendiente'"
        ),
        pool.query(
          'SELECT COUNT(*)::int AS activos FROM centros_reciclaje WHERE activo = TRUE'
        ),
        pool.query(
          "SELECT COUNT(*)::int AS activas FROM rutas_recoleccion WHERE estado = 'activa'"
        ),
      ]);

    const totalSolicitudes = totalRes.rows[0].total;
    const solicitudesAtendidas = atendidasRes.rows[0].atendidas;
    const solicitudesEnProceso = procesoRes.rows[0].en_proceso;
    const solicitudesPendientes = pendientesRes.rows[0].pendientes;
    const centrosActivos = centrosRes.rows[0].activos;
    const rutasActivas = rutasRes.rows[0].activas;

    const porcentajeCumplimiento =
      totalSolicitudes > 0
        ? `${Math.round((solicitudesAtendidas / totalSolicitudes) * 100)}%`
        : '0%';

    res.json({
      totalSolicitudes,
      solicitudesAtendidas,
      solicitudesEnProceso,
      solicitudesPendientes,
      porcentajeCumplimiento,
      centrosActivos,
      rutasActivas,
    });
  } catch (err) {
    next(err);
  }
});

// Registro ligero de eventos de uso
router.post('/eventos', async (req, res) => {
  res.status(201).json({
    registrado: true,
    evento: req.body?.evento || 'interaccion',
    marcaTiempo: new Date().toISOString(),
  });
});

module.exports = router;