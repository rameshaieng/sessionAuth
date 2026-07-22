'use strict';

const ApiError = require('../utils/ApiError');

/**
 * Role-based authorization guard (future admin support).
 * Must run after `requireAuth`. Responds 403 if the session user's role
 * is not in the allowed list.
 *
 * @param {...string} allowedRoles e.g. requireRole('admin')
 * @returns {import('express').RequestHandler}
 */
function requireRole(...allowedRoles) {
  return function authorize(req, res, next) {
    const user = req.session && req.session.user;
    if (!user) {
      return next(ApiError.unauthorized());
    }
    if (!allowedRoles.includes(user.role)) {
      return next(ApiError.forbidden());
    }
    return next();
  };
}

module.exports = { requireRole };
