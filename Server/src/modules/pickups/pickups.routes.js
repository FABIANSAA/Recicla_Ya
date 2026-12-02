const express = require('express');
const {
  listarSolicitudes,
  obtenerSolicitudPorId,
  crearSolicitud,
  actualizarEstadoSolicitud,
  asignarSolicitudARuta,
} = require('./pickups.service');

const router = express.Router();

// GET /api/solicitudes?estado=pendiente&ciudadanoId=<uuid>
router.get('/', async (req, res, next) => {
  try {
    const { estado, ciudadanoId } = req.query;
    const items = await listarSolicitudes({ estado, ciudadanoId });
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const solicitud = await crearSolicitud(req.body);
    res.status(201).json(solicitud);
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const solicitud = await obtenerSolicitudPorId(req.params.id);
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    res.json(solicitud);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/estado', async (req, res, next) => {
  try {
    const { estado, ubicacionVivo } = req.body || {};
    const solicitud = await actualizarEstadoSolicitud(req.params.id, { estado, ubicacionVivo });
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    res.json(solicitud);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/asignar', async (req, res, next) => {
  try {
    const { rutaId, gestorId } = req.body || {};
    const solicitud = await asignarSolicitudARuta(req.params.id, { rutaId, gestorId });
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    res.json(solicitud);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
