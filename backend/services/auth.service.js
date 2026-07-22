'use strict';

/**
 * Authentication business logic: registration, credential verification,
 * and the session payload shape. Controllers stay thin and delegate here.
 */

const bcrypt = require('bcrypt');
const UserModel = require('../models/user.model');
const ApiError = require('../utils/ApiError');
const config = require('../config/env');

const AuthService = {
  /**
   * Register a new user. Rejects duplicate emails; hashes the password.
   * @param {{first_name:string,last_name:string,email:string,mobile:string,password:string}} input
   * @returns {Promise<object>} public user (no password)
   */
  async register(input) {
    const email = input.email.toLowerCase().trim();

    if (await UserModel.existsByEmail(email)) {
      throw ApiError.conflict('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, config.security.bcryptRounds);

    const userId = await UserModel.create({
      firstName: input.first_name.trim(),
      lastName: input.last_name.trim(),
      email,
      mobile: input.mobile.trim(),
      passwordHash,
    });

    const user = await UserModel.findById(userId);
    return AuthService.toPublicUser(user);
  },

  /**
   * Verify email + password. Returns the user on success; throws a generic
   * 401 on any failure (no user-enumeration).
   * @param {string} email
   * @param {string} password
   * @returns {Promise<object>} full user row (incl. role) for session building
   */
  async verifyCredentials(email, password) {
    const normalizedEmail = email.toLowerCase().trim();
    const user = await UserModel.findByEmail(normalizedEmail);

    // Always run a compare to reduce timing differences between
    // "no such user" and "wrong password".
    const hash = user ? user.password_hash : '$2b$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva';
    const matches = await bcrypt.compare(password, hash);

    if (!user || !matches) {
      throw ApiError.unauthorized('Invalid email or password');
    }

    return user;
  },

  /**
   * Build the minimal session payload. Never includes the password hash.
   * @param {object} user
   * @returns {{id:number,email:string,first_name:string,role:string}}
   */
  buildSessionUser(user) {
    return {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      role: user.role,
    };
  },

  /**
   * Shape a user row for API responses (safe subset).
   * @param {object} user
   * @returns {object}
   */
  toPublicUser(user) {
    return {
      id: user.id,
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      mobile: user.mobile,
      role: user.role,
      created_at: user.created_at,
    };
  },
};

module.exports = AuthService;
