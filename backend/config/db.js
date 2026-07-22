'use strict';

/**
 * MySQL connection pool (mysql2/promise).
 * A single shared pool is created for the whole process. All models
 * use parameterized queries through this pool — never string concatenation.
 */

const mysql = require('mysql2/promise');
const config = require('./env');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  waitForConnections: true,
  connectionLimit: config.db.connectionLimit,
  queueLimit: 0,
  namedPlaceholders: false,
  charset: 'utf8mb4_general_ci',
});

/**
 * Verify the database is reachable. Called once on server boot.
 * @returns {Promise<void>}
 */
async function assertConnection() {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
  } finally {
    connection.release();
  }
}

module.exports = { pool, assertConnection };
