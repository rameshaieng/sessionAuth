'use strict';

const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Collects the result of the express-validator chains attached to a route.
 * If any rule failed, throws a 400 ApiError with the field-level details.
 * Place this after the validator array on each route.
 *
 * @type {import('express').RequestHandler}
 */
function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((err) => ({
    field: err.path,
    message: err.msg,
  }));

  return next(ApiError.badRequest('Validation failed', errors));
}

module.exports = { validate };
