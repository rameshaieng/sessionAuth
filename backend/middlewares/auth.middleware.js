'use strict';

const ApiError = require('../utils/ApiError');

/**
 * Authentication guard. Allows the request through only if a valid
 * session with a logged-in user exists. Otherwise responds 401 so the
 * frontend can redirect to the login page.
 *
 * @type {import('express').RequestHandler}
 */
function requireAuth(req, res, next) {
  if (req.session && req.session.user && req.session.user.id) {
    return next();
  }
  return next(ApiError.unauthorized('You must be logged in to access this resource'));
}

module.exports = { requireAuth };
