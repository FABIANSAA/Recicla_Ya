const express = require('express');
const { pool } = require('../../db/pool');

const router = express.Router();

// Actualizar la zona de un usuario
router.patch('/:id/zona', async (req, res, next) => {
  try {
    if (req.usuario.rol !== 'administrador' && req.usuario.id !== req.params.id) {
      return res.status(403).json({ error: 'Solo puedes cambiar tu propia zona.' });
    }
    const zona = String(req.body?.zona || '').trim();
    if (!zona) return res.status(400).json({ error: 'La zona es obligatoria.' });

    const { rows } = await pool.query(
      'UPDATE usuarios SET zona = $1 WHERE id::text = $2 RETURNING id, nombre, correo, rol, zona',
      [zona, req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ usuario: rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
