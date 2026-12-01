const express = require('express');
const { listarRutas, crearRuta } = require('./routes.service');
const { actualizarUbicacionVehiculo } = require('../tracking/tracking.service');

const router = express.Router();

// Listar rutas activas y asignadas desde PostgreSQL
router.get('/', async (_req, res, next) => {
  try {
    const rutas = await listarRutas();
    res.json({ rutas });
  } catch (err) {
    next(err);
  }
});

// Crear y asignar una nueva ruta de recolección
router.post('/', async (req, res, next) => {
  try {
    const ruta = await crearRuta(req.body);
    res.status(201).json({ ruta });
  } catch (err) {
    next(err);
  }
});

// Actualizar telemetría GPS del carro recolector en vivo
router.post('/:id/telemetria', async (req, res, next) => {
  try {
    const latitud = req.body.latitud ?? req.body.lat;
    const longitud = req.body.longitud ?? req.body.lng;

    if (latitud === undefined || longitud === undefined) {
      return res.status(400).json({ error: 'Latitud y longitud son obligatorias.' });
    }

    const ubicacion = await actualizarUbicacionVehiculo({
      rutaId: req.params.id,
      latitud: Number(latitud),
      longitud: Number(longitud),
    });

    if (!ubicacion) {
      return res.status(404).json({ error: 'Ruta no encontrada.' });
    }

    res.json({ ubicacion });
  } catch (err) {
    next(err);
  }
});

module.exports = router;