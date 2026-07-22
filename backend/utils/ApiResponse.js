'use strict';

/**
 * Uniform success envelope: { success, message, data }.
 * Every controller responds through this helper so the frontend can
 * parse responses consistently.
 */
class ApiResponse {
  /**
   * @param {import('express').Response} res
   * @param {number} statusCode
   * @param {string} message
   * @param {*} [data]
   */
  static send(res, statusCode, message, data = null) {
    return res.status(statusCode).json({
      success: statusCode < 400,
      message,
      data,
    });
  }

  static ok(res, message, data = null) {
    return ApiResponse.send(res, 200, message, data);
  }

  static created(res, message, data = null) {
    return ApiResponse.send(res, 201, message, data);
  }
}

module.exports = ApiResponse;
