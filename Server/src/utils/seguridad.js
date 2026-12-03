const crypto = require('crypto');
const { promisify } = require('util');
const jwt = require('jsonwebtoken');
const config = require('../config/env');

const scrypt = promisify(crypto.scrypt);
const PREFIJO = 'scrypt$';

async function cifrarContrasena(contrasena) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = await scrypt(contrasena, sal, 64);
  return `${PREFIJO}${sal}$${hash.toString('hex')}`;
}

const estaCifrada = (guardada) => String(guardada).startsWith(PREFIJO);

async function verificarContrasena(contrasena, guardada) {
  // Cuentas antiguas en texto plano: se cifran al iniciar sesión (ver auth.routes.js)
  if (!estaCifrada(guardada)) return contrasena === guardada;

  const [, sal, hash] = guardada.split('$');
  const esperado = Buffer.from(hash, 'hex');
  const recibido = await scrypt(contrasena, sal, esperado.length);
  return crypto.timingSafeEqual(recibido, esperado);
}

function firmarToken(usuario) {
  return jwt.sign({}, config.jwtSecret, { subject: String(usuario.id), expiresIn: '7d' });
}

// Devuelve el id del usuario, o null si el token no es válido
function leerToken(token) {
  try {
    return jwt.verify(token, config.jwtSecret).sub;
  } catch (_) {
    return null;
  }
}

module.exports = { cifrarContrasena, estaCifrada, verificarContrasena, firmarToken, leerToken };
