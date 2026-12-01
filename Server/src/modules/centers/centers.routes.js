const express = require('express');
const { pool } = require('../../db/pool');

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
  };
}

// Listar / buscar centros de reciclaje en PostgreSQL
router.get('/', async (req, res, next) => {
  try {
    const buscar = req.query.buscar || req.query.q || '';
    const tipoResiduo = req.query.tipoResiduo || req.query.wasteType || 'todos';
    const filtroResiduo = tipoResiduo === 'all' ? 'todos' : tipoResiduo;

    const { rows } = await pool.query(
      `SELECT *
       FROM centros_reciclaje
       WHERE activo = TRUE
         AND (
           LOWER(nombre) LIKE LOWER($1)
           OR LOWER(zona) LIKE LOWER($1)
           OR LOWER(direccion) LIKE LOWER($1)
         )
         AND ($2 = 'todos' OR $2 = ANY(residuos_aceptados))
       ORDER BY creado_en DESC`,
      [`%${buscar.trim()}%`, filtroResiduo]
    );

    res.json({ centros: rows.map(formatearCentro) });
  } catch (err) {
    next(err);
  }
});

// Crear nuevo centro de reciclaje en PostgreSQL
router.post('/', async (req, res, next) => {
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

module.exports = router;