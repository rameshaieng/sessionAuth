'use strict';

/**
 * Wraps an async route handler so any rejected promise is forwarded to
 * Express's error pipeline instead of crashing the process. Every async
 * controller is wrapped with this.
 *
 * @param {(req: import('express').Request, res: import('express').Response, next: import('express').NextFunction) => Promise<*>} fn
 * @returns {import('express').RequestHandler}
 */
function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
