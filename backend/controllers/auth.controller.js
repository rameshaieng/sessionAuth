'use strict';

/**
 * Auth controllers — thin HTTP glue. They parse the request, invoke the
 * service, manage the session lifecycle, and respond. Business logic lives
 * in auth.service.js; cart merge lives in cart.service.js.
 */

const AuthService = require('../services/auth.service');
const CartService = require('../services/cart.service');
const ApiResponse = require('../utils/ApiResponse');
const ApiError = require('../utils/ApiError');
const config = require('../config/env');

const REMEMBER_ME_MS = 1000 * 60 * 60 * 24 * config.session.maxAgeDays;

/**
 * Promisified session.regenerate.
 */
function regenerateSession(req) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((err) => (err ? reject(err) : resolve()));
  });
}

/**
 * Promisified session.save.
 */
function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((err) => (err ? reject(err) : resolve()));
  });
}

/**
 * Promisified session.destroy.
 */
function destroySession(req) {
  return new Promise((resolve, reject) => {
    req.session.destroy((err) => (err ? reject(err) : resolve()));
  });
}

const AuthController = {
  /**
   * POST /api/auth/register
   */
  async register(req, res) {
    const user = await AuthService.register(req.body);
    return ApiResponse.created(res, 'Registration successful. Please sign in.', { user });
  },

  /**
   * POST /api/auth/login
   * Verifies credentials, regenerates the session (fixation defense),
   * merges the guest cart, and applies the Remember Me cookie lifetime.
   */
  async login(req, res) {
    const { email, password, rememberMe } = req.body;

    const user = await AuthService.verifyCredentials(email, password);

    // Preserve the guest cart across regenerate() (which wipes the session).
    const guestCart = (req.session && req.session.cart) || [];

    await regenerateSession(req);

    // Restore guest cart onto the fresh session so the merge can consume it.
    req.session.cart = guestCart;
    req.session.user = AuthService.buildSessionUser(user);

    // Remember Me controls cookie lifetime; otherwise it's a session cookie.
    req.session.cookie.maxAge = rememberMe ? REMEMBER_ME_MS : null;

    // Merge guest cart into the user's DB cart, then clear it from session.
    await CartService.mergeGuestCartIntoUser(req, user.id);

    await saveSession(req);

    return ApiResponse.ok(res, 'Login successful', { user: AuthService.toPublicUser(user) });
  },

  /**
   * POST /api/auth/logout
   */
  async logout(req, res) {
    await destroySession(req);
    res.clearCookie(config.session.name, {
      httpOnly: true,
      secure: config.isProduction,
      sameSite: 'lax',
      path: '/',
    });
    return ApiResponse.ok(res, 'Logout successful');
  },

  /**
   * GET /api/auth/me
   * Returns the logged-in user for boot-time session restoration.
   */
  async me(req, res) {
    if (!req.session || !req.session.user) {
      throw ApiError.unauthorized('Not authenticated');
    }
    return ApiResponse.ok(res, 'Authenticated', { user: req.session.user });
  },
};

module.exports = AuthController;
