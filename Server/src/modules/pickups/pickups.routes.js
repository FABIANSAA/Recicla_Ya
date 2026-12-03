const express = require('express');
const {
  listarSolicitudes,
  obtenerSolicitudPorId,
  crearSolicitud,
  actualizarEstadoSolicitud,
  asignarSolicitudARuta,
  puedeVerSolicitud,
} = require('./pickups.service');
const { permitirRoles } = require('../../middlewares/autenticar');

const router = express.Router();

// GET /api/solicitudes?estado=pendiente&ciudadanoId=<uuid>&gestorId=<uuid>
router.get('/', async (req, res, next) => {
  try {
    const { id, rol } = req.usuario;
    const filtros = { estado: req.query.estado };
    // Solo el administrador elige de quién ver solicitudes; los demás ven las suyas
    if (rol === 'ciudadano') filtros.ciudadanoId = id;
    else if (rol === 'gestor') filtros.gestorId = id;
    else Object.assign(filtros, { ciudadanoId: req.query.ciudadanoId, gestorId: req.query.gestorId });

    const items = await listarSolicitudes(filtros);
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.post('/', permitirRoles('ciudadano', 'administrador'), async (req, res, next) => {
  try {
    const { id, rol } = req.usuario;
    const ciudadanoId = (rol === 'administrador' && req.body.ciudadanoId) || id;
    res.status(201).json(await crearSolicitud({ ...req.body, ciudadanoId }));
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const solicitud = await obtenerSolicitudPorId(req.params.id);
    if (!solicitud || !puedeVerSolicitud(req.usuario, solicitud)) {
      return res.status(404).json({ error: 'Solicitud no encontrada.' });
    }
    res.json(solicitud);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/estado', permitirRoles('gestor', 'administrador'), async (req, res, next) => {
  try {
    const { estado, ubicacionVivo, motivo } = req.body || {};
    const solicitud = await actualizarEstadoSolicitud(req.params.id, {
      estado,
      ubicacionVivo,
      motivo,
      actor: req.usuario,
    });
    if (!solicitud) return res.status(404).json({ error: 'Solicitud no encontrada.' });
    res.json(solicitud);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/asignar', permitirRoles('administrador'), async (req, res, next) => {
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
