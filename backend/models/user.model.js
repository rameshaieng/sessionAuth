'use strict';

/**
 * User data-access layer. All SQL for the `users` table lives here.
 * Every query is parameterized to prevent SQL injection.
 */

const { pool } = require('../config/db');

const UserModel = {
  /**
   * Find a user by email (includes password_hash for login verification).
   * @param {string} email
   * @returns {Promise<object|null>}
   */
  async findByEmail(email) {
    const [rows] = await pool.execute(
      `SELECT id, first_name, last_name, email, mobile, password_hash, role, created_at, updated_at
         FROM users
        WHERE email = ?
        LIMIT 1`,
      [email]
    );
    return rows[0] || null;
  },

  /**
   * Find a user by id (no password hash).
   * @param {number} id
   * @returns {Promise<object|null>}
   */
  async findById(id) {
    const [rows] = await pool.execute(
      `SELECT id, first_name, last_name, email, mobile, role, created_at, updated_at
         FROM users
        WHERE id = ?
        LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },

  /**
   * Check whether an email is already registered.
   * @param {string} email
   * @returns {Promise<boolean>}
   */
  async existsByEmail(email) {
    const [rows] = await pool.execute('SELECT 1 FROM users WHERE email = ? LIMIT 1', [email]);
    return rows.length > 0;
  },

  /**
   * Insert a new user.
   * @param {{firstName:string,lastName:string,email:string,mobile:string,passwordHash:string}} data
   * @returns {Promise<number>} the new user id
   */
  async create({ firstName, lastName, email, mobile, passwordHash }) {
    const [result] = await pool.execute(
      `INSERT INTO users (first_name, last_name, email, mobile, password_hash)
       VALUES (?, ?, ?, ?, ?)`,
      [firstName, lastName, email, mobile, passwordHash]
    );
    return result.insertId;
  },
};

module.exports = UserModel;
