const { pool } = require('../db/pool');
const { leerToken } = require('../utils/seguridad');

// Se consulta la base en cada petición: así un cambio de rol o una baja aplican de inmediato
async function usuarioDesdeToken(token) {
  const id = token && leerToken(token);
  if (!id) return null;
  const { rows } = await pool.query(
    'SELECT id, nombre, rol, zona FROM usuarios WHERE id = $1 AND activo = TRUE',
    [id]
  );
  return rows[0] || null;
}

async function autenticar(req, res, next) {
  try {
    const token = (req.headers.authorization || '').replace(/^Bearer /i, '');
    req.usuario = await usuarioDesdeToken(token);
    if (!req.usuario) {
      return res.status(401).json({ error: 'Tu sesión no es válida o venció. Inicia sesión de nuevo.' });
    }
    next();
  } catch (err) {
    next(err);
  }
}

const permitirRoles = (...roles) => (req, res, next) =>
  roles.includes(req.usuario.rol)
    ? next()
    : res.status(403).json({ error: 'No tienes permiso para realizar esta acción.' });

module.exports = { autenticar, permitirRoles, usuarioDesdeToken };
