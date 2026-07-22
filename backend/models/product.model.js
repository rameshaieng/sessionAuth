'use strict';

/**
 * Product data-access layer. All SQL for the `products` table lives here.
 */

const { pool } = require('../config/db');

const ProductModel = {
  /**
   * List products with optional category/search filters and pagination.
   * @param {{category?:string,q?:string,limit:number,offset:number}} opts
   * @returns {Promise<object[]>}
   */
  async findAll({ category, q, limit, offset }) {
    const where = [];
    const params = [];

    if (category) {
      where.push('category = ?');
      params.push(category);
    }
    if (q) {
      where.push('(title LIKE ? OR description LIKE ? OR brand LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';

    // LIMIT/OFFSET are validated integers from the service layer, injected safely.
    const sql = `
      SELECT id, title, description, brand, category, image, price, stock, rating, created_at
        FROM products
        ${whereClause}
       ORDER BY created_at DESC
       LIMIT ${limit} OFFSET ${offset}`;

    const [rows] = await pool.execute(sql, params);
    return rows;
  },

  /**
   * Total count matching the same filters (for pagination metadata).
   * @param {{category?:string,q?:string}} opts
   * @returns {Promise<number>}
   */
  async count({ category, q }) {
    const where = [];
    const params = [];

    if (category) {
      where.push('category = ?');
      params.push(category);
    }
    if (q) {
      where.push('(title LIKE ? OR description LIKE ? OR brand LIKE ?)');
      const like = `%${q}%`;
      params.push(like, like, like);
    }

    const whereClause = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const [rows] = await pool.execute(`SELECT COUNT(*) AS total FROM products ${whereClause}`, params);
    return rows[0].total;
  },

  /**
   * Find a single product by id.
   * @param {number} id
   * @returns {Promise<object|null>}
   */
  async findById(id) {
    const [rows] = await pool.execute(
      `SELECT id, title, description, brand, category, image, price, stock, rating, created_at
         FROM products
        WHERE id = ?
        LIMIT 1`,
      [id]
    );
    return rows[0] || null;
  },
};

module.exports = ProductModel;
