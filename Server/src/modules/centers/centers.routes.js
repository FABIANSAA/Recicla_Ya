const express = require('express');
const { pool } = require('../../db/pool');
const { permitirRoles } = require('../../middlewares/autenticar');

const router = express.Router();

function formatearCentro(c) {
  return {
    id: c.id,
    nombre: c.nombre,
    direccion: c.direccion,
    zona: c.zona,
    horario: c.horario,
    residuosAceptados: c.residuos_aceptados || [],
    latitud: Number(c.latitud),
    longitud: Number(c.longitud),
    activo: c.activo !== false,
  };
}

// Listar / buscar centros de reciclaje en PostgreSQL
router.get('/', async (req, res, next) => {
  try {
    const buscar = req.query.buscar || req.query.q || '';
    const tipoResiduo = req.query.tipoResiduo || req.query.wasteType || 'todos';
    const filtroResiduo = tipoResiduo === 'all' ? 'todos' : tipoResiduo;
    const zonaQ = req.query.zona || 'todas';
    const filtroZona = zonaQ === 'all' ? 'todas' : zonaQ;
    const incluirInactivos = req.query.incluirInactivos === 'true';

    const { rows } = await pool.query(
      `SELECT *
       FROM centros_reciclaje
       WHERE ($3 OR activo = TRUE)
         AND ($4 = 'todas' OR zona = $4)
         AND (
           LOWER(nombre) LIKE LOWER($1)
           OR LOWER(zona) LIKE LOWER($1)
           OR LOWER(direccion) LIKE LOWER($1)
         )
         AND ($2 = 'todos' OR $2 = ANY(residuos_aceptados))
       ORDER BY creado_en DESC`,
      [`%${buscar.trim()}%`, filtroResiduo, incluirInactivos, filtroZona]
    );

    res.json({ centros: rows.map(formatearCentro) });
  } catch (err) {
    next(err);
  }
});

// Crear nuevo centro de reciclaje en PostgreSQL
router.post('/', permitirRoles('administrador'), async (req, res, next) => {
  try {
    const nombre = req.body.nombre || req.body.name;
    const direccion = req.body.direccion || req.body.address;
    const zona = req.body.zona || req.body.zone || 'Zona Centro';
    const horario = req.body.horario || req.body.schedule;
    const residuosAceptados =
      req.body.residuosAceptados || req.body.acceptedWaste || ['reciclable', 'organico'];
    const latitud = Number(req.body.latitud ?? req.body.lat ?? 3.8805);
    const longitud = Number(req.body.longitud ?? req.body.lng ?? -77.071);

    if (!nombre || !direccion || !horario) {
      return res
        .status(400)
        .json({ error: 'Nombre, dirección y horario son obligatorios.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO centros_reciclaje
         (nombre, direccion, zona, horario, residuos_aceptados, latitud, longitud)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [nombre.trim(), direccion.trim(), zona.trim(), horario.trim(), residuosAceptados, latitud, longitud]
    );

    res.status(201).json({ centro: formatearCentro(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// Activar / desactivar un centro (panel administrador)
router.patch('/:id/disponibilidad', permitirRoles('administrador'), async (req, res, next) => {
  try {
    const { activo } = req.body || {};
    if (typeof activo !== 'boolean') {
      return res.status(400).json({ error: 'El campo "activo" debe ser true o false.' });
    }
    const { rows } = await pool.query(
      'UPDATE centros_reciclaje SET activo = $1 WHERE id::text = $2 RETURNING *',
      [activo, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Centro no encontrado.' });
    res.json({ centro: formatearCentro(rows[0]) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;