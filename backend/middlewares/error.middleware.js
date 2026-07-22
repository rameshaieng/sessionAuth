'use strict';

const config = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Global exception handler. Converts any thrown/forwarded error into a
 * safe JSON response. Never leaks stack traces or internal messages to
 * clients in production.
 *
 * @type {import('express').ErrorRequestHandler}
 */
// eslint-disable-next-line no-unused-vars -- Express identifies error handlers by arity (4 args)
function errorHandler(err, req, res, next) {
  let error = err;

  // Normalize known non-ApiError cases into ApiError.
  if (!(error instanceof ApiError)) {
    // Duplicate key from MySQL (e.g. unique email) — defensive; services also guard this.
    if (error && error.code === 'ER_DUP_ENTRY') {
      error = ApiError.conflict('A record with these details already exists');
    } else {
      const message = config.isProduction ? 'Something went wrong' : (error && error.message) || 'Something went wrong';
      error = new ApiError(500, message);
      error.isOperational = false;
    }
  }

  // Log server-side. In production, hide stack traces from responses but keep them in logs.
  if (!error.isOperational || error.statusCode >= 500) {
    // eslint-disable-next-line no-console
    console.error(`[ERROR] ${req.method} ${req.originalUrl} ->`, err && err.stack ? err.stack : err);
  }

  const payload = {
    success: false,
    message: error.message,
    errors: error.errors && error.errors.length ? error.errors : undefined,
  };

  // Expose stack only outside production for debugging.
  if (!config.isProduction && err && err.stack) {
    payload.stack = err.stack;
  }

  res.status(error.statusCode || 500).json(payload);
}

module.exports = { errorHandler };
