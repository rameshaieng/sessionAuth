'use strict';

/**
 * HTTP entry point. Verifies the database connection, starts the server,
 * and wires graceful shutdown so in-flight requests and DB connections
 * close cleanly.
 */

const app = require('./app');
const config = require('./config/env');
const { assertConnection, pool } = require('./config/db');

let server;

async function start() {
  // Fail fast if MySQL is unreachable.
  await assertConnection();

  server = app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`API listening on http://localhost:${config.port} (${config.nodeEnv})`);
  });
}

/**
 * Graceful shutdown: stop accepting connections, then close the DB pool.
 * @param {string} signal
 */
async function shutdown(signal) {
  // eslint-disable-next-line no-console
  console.log(`\n${signal} received. Shutting down gracefully...`);
  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await pool.end();
    // eslint-disable-next-line no-console
    console.log('Closed HTTP server and database pool.');
    process.exit(0);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Error during shutdown:', err);
    process.exit(1);
  }
}

['SIGINT', 'SIGTERM'].forEach((signal) => process.on(signal, () => shutdown(signal)));

process.on('unhandledRejection', (reason) => {
  // eslint-disable-next-line no-console
  console.error('Unhandled promise rejection:', reason);
});

start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
