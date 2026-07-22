'use strict';

/**
 * express-session configuration backed by MySQL (express-mysql-session).
 * Sessions are persisted in the `sessions` table so they survive restarts
 * and can scale across multiple app instances.
 */

const session = require('express-session');
const MySQLStoreFactory = require('express-mysql-session')(session);
const config = require('./env');

const oneDayMs = 1000 * 60 * 60 * 24;

// The store manages its own short-lived connections to MySQL.
const sessionStore = new MySQLStoreFactory({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  createDatabaseTable: true,
  clearExpired: true,
  checkExpirationInterval: 1000 * 60 * 15, // purge expired sessions every 15 min
  expiration: oneDayMs * config.session.maxAgeDays,
  schema: {
    tableName: 'sessions',
    columnNames: {
      session_id: 'session_id',
      expires: 'expires',
      data: 'data',
    },
  },
});

/**
 * Build the express-session middleware options.
 * `maxAge` is intentionally left undefined here — login sets it per request
 * based on the "Remember Me" choice (see auth.service.js).
 */
const sessionOptions = {
  name: config.session.name,
  secret: config.session.secret,
  store: sessionStore,
  resave: false, // don't write unchanged sessions
  saveUninitialized: false, // don't create sessions for anonymous visitors until needed
  rolling: true, // refresh cookie maxAge on every response for active users
  cookie: {
    httpOnly: true, // JS in the browser cannot read the cookie (mitigates XSS token theft)
    secure: config.isProduction, // HTTPS-only in production
    sameSite: 'lax', // mitigates CSRF while allowing top-level navigation
    path: '/',
    // maxAge is set dynamically on login; undefined => session cookie (cleared on browser close)
  },
};

module.exports = { session, sessionStore, sessionOptions };
