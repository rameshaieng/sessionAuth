'use strict';

/**
 * One-shot database provisioning script.
 * Runs schema.sql then seed.sql against the configured MySQL server.
 * Usage: `npm run db:setup`
 *
 * Connects without selecting a database first (schema.sql creates it),
 * with multipleStatements enabled so the .sql files run as-is.
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const config = require('../config/env');

async function runSqlFile(connection, filePath) {
  const sql = fs.readFileSync(filePath, 'utf8');
  await connection.query(sql);
}

async function main() {
  const connection = await mysql.createConnection({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    multipleStatements: true,
  });

  try {
    // eslint-disable-next-line no-console
    console.log('Applying schema.sql ...');
    await runSqlFile(connection, path.join(__dirname, 'schema.sql'));

    // eslint-disable-next-line no-console
    console.log('Applying seed.sql ...');
    await runSqlFile(connection, path.join(__dirname, 'seed.sql'));

    // eslint-disable-next-line no-console
    console.log('Database setup complete.');
  } finally {
    await connection.end();
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Database setup failed:', err.message);
  process.exit(1);
});
