const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env'), override: true });

module.exports = {
  port: Number(process.env.PORT || 4001),
  wsIntervalMs: Number(process.env.WS_INTERVAL_MS || 5000),
  pg: {
    host: process.env.PGHOST || 'localhost',
    port: Number(process.env.PGPORT || 5432),
    database: process.env.PGDATABASE || 'reciclaya_db',
    user: process.env.PGUSER || 'reciclaya_user',
    password: String(process.env.PGPASSWORD ?? '2411'),
  },
};