const express = require('express');
const { pool } = require('../../db/pool');

const router = express.Router();

function mapearRol(rol) {
  if (rol === 'citizen' || rol === 'ciudadano') return 'ciudadano';
  if (rol === 'manager' || rol === 'gestor') return 'gestor';
  if (rol === 'admin' || rol === 'administrador') return 'administrador';
  return rol;
}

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

// Iniciar sesión (por correo/contraseña o acceso rápido por rol)
router.post('/iniciar-sesion', async (req, res, next) => {
  try {
    const correo = req.body.correo || req.body.email;
    const contrasena = req.body.contrasena || req.body.password;
    const rolRapido = req.body.rolRapido || req.body.quickRole;

    let resultado;
    if (rolRapido) {
      const rolNormalizado = mapearRol(rolRapido);
      resultado = await pool.query(
        'SELECT * FROM usuarios WHERE rol = $1 ORDER BY creado_en ASC LIMIT 1',
        [rolNormalizado]
      );
    } else {
      if (!correo) {
        return res.status(400).json({ error: 'Ingresa tu correo.' });
      }
      resultado = await pool.query(
        'SELECT * FROM usuarios WHERE LOWER(correo) = LOWER($1) LIMIT 1',
        [correo.trim()]
      );
      if (resultado.rows.length && contrasena && resultado.rows[0].contrasena !== contrasena) {
        return res.status(401).json({ error: 'Contraseña incorrecta.' });
      }
    }

    if (!resultado.rows.length) {
      return res.status(401).json({ error: 'Usuario no encontrado en la base de datos.' });
    }

    const usuario = formatearUsuario(resultado.rows[0]);
    res.json({
      token: `token-pg-${usuario.id}`,
      usuario,
    });
  } catch (err) {
    next(err);
  }
});

// Registrar nuevo ciudadano en PostgreSQL
router.post('/registro', async (req, res) => {
  try {
    const nombre = (req.body.nombre || '').trim();
    const correo = (req.body.correo || '').trim().toLowerCase();
    const contrasena = req.body.contrasena || '';
    const zona = (req.body.zona || 'Zona Centro').trim();
    const rol = (req.body.rol || 'ciudadano').trim();

    if (!nombre || !correo || !contrasena) {
      return res.status(400).json({ error: 'Todos los campos son obligatorios.' });
    }

    const existe = await pool.query(
      'SELECT id FROM usuarios WHERE LOWER(correo) = LOWER($1)',
      [correo]
    );
    if (existe.rows.length > 0) {
      return res.status(409).json({ error: 'Este correo ya está registrado.' });
    }

    const resultado = await pool.query(
      `INSERT INTO usuarios (nombre, correo, contrasena, rol, zona)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, nombre, correo, rol, zona`,
      [nombre, correo, contrasena, rol, zona]
    );

    const usuario = resultado.rows[0];
    return res.status(201).json({ usuario });
  } catch (error) {
    console.error('Error en registro:', error);
    return res.status(500).json({ error: 'Error al registrar el usuario.' });
  }
});

// Listar gestores / conductores para asignación de rutas
router.get('/gestores', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, nombre, correo, rol, zona, placa_vehiculo
       FROM usuarios
       WHERE rol = 'gestor'
       ORDER BY nombre ASC`
    );
    res.json({ gestores: rows.map(formatearUsuario) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;