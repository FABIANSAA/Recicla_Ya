const { Pool } = require('pg');
const config = require('../config/env');

const pool = new Pool({
  host: config.pg.host,
  port: config.pg.port,
  database: config.pg.database, // 'reciclaya_db'
  user: config.pg.user,
  password: config.pg.password,
});

module.exports = { pool };