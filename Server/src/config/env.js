const path = require('path');
const crypto = require('crypto');
// Las pruebas usan .env.test para no tocar la base real
const archivo = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
require('dotenv').config({ path: path.resolve(__dirname, '../..', archivo), override: true });

module.exports = {
  port: Number(process.env.PORT || 4001),
  wsIntervalMs: Number(process.env.WS_INTERVAL_MS || 10000),
  // Sin JWT_SECRET se usa una clave temporal: las sesiones se cierran al reiniciar el servidor
  jwtSecret: process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex'),
  // Acceso rápido por rol, sin contraseña. Solo para desarrollo
  demoLogin: process.env.ENABLE_DEMO_LOGIN === 'true',
  pg: {
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'reciclaya_db',
    user: process.env.PGUSER || 'reciclaya_user',
    password: String(process.env.PGPASSWORD ?? ''),
  },
};
