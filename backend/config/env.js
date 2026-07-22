'use strict';

/**
 * Centralized, validated environment configuration.
 * Loads .env once and fails fast if a required variable is missing,
 * so the rest of the app can trust these values.
 */

require('dotenv').config();

/**
 * Read a required env var or throw at boot.
 * @param {string} key
 * @returns {string}
 */
function required(key) {
  const value = process.env[key];
  if (value === undefined || value === '') {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

/**
 * Read an optional env var with a fallback.
 * @param {string} key
 * @param {string} fallback
 * @returns {string}
 */
function optional(key, fallback) {
  const value = process.env[key];
  return value === undefined || value === '' ? fallback : value;
}

const nodeEnv = optional('NODE_ENV', 'development');

const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: Number(optional('PORT', '5000')),
  frontendUrl: optional('FRONTEND_URL', 'http://localhost:5173'),

  db: {
    host: optional('DB_HOST', 'localhost'),
    port: Number(optional('DB_PORT', '3306')),
    user: required('DB_USER'),
    password: optional('DB_PASSWORD', ''),
    database: required('DB_NAME'),
    connectionLimit: Number(optional('DB_CONNECTION_LIMIT', '10')),
  },

  session: {
    secret: required('SESSION_SECRET'),
    name: optional('SESSION_NAME', 'connect.sid'),
    maxAgeDays: Number(optional('SESSION_MAX_AGE_DAYS', '30')),
  },

  security: {
    bcryptRounds: Number(optional('BCRYPT_ROUNDS', '12')),
    loginRateMax: Number(optional('LOGIN_RATE_MAX', '10')),
    loginRateWindowMin: Number(optional('LOGIN_RATE_WINDOW_MIN', '15')),
  },
};

module.exports = config;
