'use strict';

const ApiError = require('../utils/ApiError');

/**
 * Catch-all for unmatched routes. Runs after all real routes and forwards
 * a 404 ApiError to the global error handler.
 *
 * @type {import('express').RequestHandler}
 */
function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

module.exports = { notFound };
