const express = require('express');
const { pool } = require('../../db/pool');
const config = require('../../config/env');
const { autenticar, permitirRoles } = require('../../middlewares/autenticar');
const {
  cifrarContrasena,
  estaCifrada,
  verificarContrasena,
  firmarToken,
} = require('../../utils/seguridad');

const router = express.Router();

const ROLES = { citizen: 'ciudadano', manager: 'gestor', admin: 'administrador' };

function formatearUsuario(u) {
  return {
    id: u.id,
    nombre: u.nombre,
    correo: u.correo,
    rol: u.rol,
    zona: u.zona,
    placaVehiculo: u.placa_vehiculo || null,
  };
}

const respuestaSesion = (u) => ({ token: firmarToken(u), usuario: formatearUsuario(u) });

// Iniciar sesión (correo y contraseña, o acceso rápido por rol en desarrollo)
router.post('/iniciar-sesion', async (req, res, next) => {
  try {
    const rolRapido = req.body.rolRapido || req.body.quickRole;
    if (rolRapido) {
      if (!config.demoLogin) {
        return res.status(403).json({ error: 'El acceso rápido de prueba está desactivado.' });
      }
      const { rows } = await pool.query(
        'SELECT * FROM usuarios WHERE rol = $1 AND activo = TRUE ORDER BY creado_en ASC LIMIT 1',
        [ROLES[rolRapido] || rolRapido]
      );
      if (!rows.length) return res.status(401).json({ error: 'No hay usuarios con ese rol.' });
      return res.json(respuestaSesion(rows[0]));
    }

    const correo = String(req.body.correo || req.body.email || '').trim();
    const contrasena = String(req.body.contrasena || req.body.password || '');
    if (!correo || !contrasena) {
      return res.status(400).json({ error: 'Ingresa tu correo y tu contraseña.' });
    }

    const { rows } = await pool.query(
      'SELECT * FROM usuarios WHERE LOWER(correo) = LOWER($1) AND activo = TRUE LIMIT 1',
      [correo]
    );
    const usuario = rows[0];
    if (!usuario || !(await verificarContrasena(contrasena, usuario.contrasena))) {
      return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    }

    if (!estaCifrada(usuario.contrasena)) {
      await pool.query('UPDATE usuarios SET contrasena = $1 WHERE id = $2', [
        await cifrarContrasena(contrasena),
        usuario.id,
      ]);
    }
    res.json(respuestaSesion(usuario));
  } catch (err) {
    next(err);
  }
});

// Registro público: siempre crea ciudadanos
router.post('/registro', async (req, res, next) => {
  try {
    const nombre = String(req.body.nombre || '').trim();
    const correo = String(req.body.correo || '').trim().toLowerCase();
    const contrasena = String(req.body.contrasena || '');
    const zona = String(req.body.zona || 'Zona Centro').trim();

    if (!nombre || !correo || !contrasena) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    }
    if (contrasena.length < 6) {
      return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
    }

    const existe = await pool.query('SELECT id FROM usuarios WHERE LOWER(correo) = $1', [correo]);
    if (existe.rows.length) {
      return res.status(409).json({ error: 'Este correo ya está registrado.' });
    }

    const { rows } = await pool.query(
      `INSERT INTO usuarios (nombre, correo, contrasena, rol, zona)
       VALUES ($1, $2, $3, 'ciudadano', $4)
       RETURNING *`,
      [nombre, correo, await cifrarContrasena(contrasena), zona]
    );
    res.status(201).json(respuestaSesion(rows[0]));
  } catch (err) {
    next(err);
  }
});

// Listar gestores para asignar solicitudes
router.get('/gestores', autenticar, permitirRoles('administrador'), async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, nombre, correo, rol, zona, placa_vehiculo
       FROM usuarios
       WHERE rol = 'gestor' AND activo = TRUE
       ORDER BY nombre ASC`
    );
    res.json({ gestores: rows.map(formatearUsuario) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
