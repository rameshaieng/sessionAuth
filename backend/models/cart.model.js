'use strict';

/**
 * Cart data-access layer for the `carts` and `cart_items` tables.
 * Uses parameterized queries and supports transactional operations
 * (needed for the guest-cart merge on login).
 */

const { pool } = require('../config/db');

const CartModel = {
  /**
   * Get the user's cart row, or null if none exists yet.
   * @param {number} userId
   * @returns {Promise<object|null>}
   */
  async findCartByUserId(userId) {
    const [rows] = await pool.execute('SELECT id, user_id, created_at FROM carts WHERE user_id = ? LIMIT 1', [userId]);
    return rows[0] || null;
  },

  /**
   * Get the user's cart id, creating the cart if it does not exist.
   * @param {number} userId
   * @param {import('mysql2/promise').PoolConnection} [conn] optional transaction connection
   * @returns {Promise<number>} cart id
   */
  async getOrCreateCartId(userId, conn = pool) {
    const [existing] = await conn.execute('SELECT id FROM carts WHERE user_id = ? LIMIT 1', [userId]);
    if (existing.length) {
      return existing[0].id;
    }
    const [result] = await conn.execute('INSERT INTO carts (user_id) VALUES (?)', [userId]);
    return result.insertId;
  },

  /**
   * Return all items in a cart joined with product data.
   * @param {number} cartId
   * @returns {Promise<object[]>}
   */
  async findItemsWithProducts(cartId) {
    const [rows] = await pool.execute(
      `SELECT ci.id AS cart_item_id,
              ci.quantity,
              p.id AS product_id,
              p.title,
              p.image,
              p.price,
              p.stock,
              p.brand,
              p.category
         FROM cart_items ci
         JOIN products p ON p.id = ci.product_id
        WHERE ci.cart_id = ?
        ORDER BY ci.id ASC`,
      [cartId]
    );
    return rows;
  },

  /**
   * Find a single cart_item by cart + product.
   * @param {number} cartId
   * @param {number} productId
   * @param {import('mysql2/promise').PoolConnection} [conn]
   * @returns {Promise<object|null>}
   */
  async findItem(cartId, productId, conn = pool) {
    const [rows] = await conn.execute(
      'SELECT id, cart_id, product_id, quantity FROM cart_items WHERE cart_id = ? AND product_id = ? LIMIT 1',
      [cartId, productId]
    );
    return rows[0] || null;
  },

  /**
   * Insert a new cart item.
   * @param {number} cartId
   * @param {number} productId
   * @param {number} quantity
   * @param {import('mysql2/promise').PoolConnection} [conn]
   * @returns {Promise<number>} new cart_item id
   */
  async insertItem(cartId, productId, quantity, conn = pool) {
    const [result] = await conn.execute(
      'INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)',
      [cartId, productId, quantity]
    );
    return result.insertId;
  },

  /**
   * Set the absolute quantity of an existing cart item.
   * @param {number} cartId
   * @param {number} productId
   * @param {number} quantity
   * @param {import('mysql2/promise').PoolConnection} [conn]
   * @returns {Promise<void>}
   */
  async updateItemQuantity(cartId, productId, quantity, conn = pool) {
    await conn.execute('UPDATE cart_items SET quantity = ? WHERE cart_id = ? AND product_id = ?', [
      quantity,
      cartId,
      productId,
    ]);
  },

  /**
   * Remove a single product line from a cart.
   * @param {number} cartId
   * @param {number} productId
   * @returns {Promise<number>} affected rows
   */
  async deleteItem(cartId, productId) {
    const [result] = await pool.execute('DELETE FROM cart_items WHERE cart_id = ? AND product_id = ?', [
      cartId,
      productId,
    ]);
    return result.affectedRows;
  },

  /**
   * Remove all items from a cart.
   * @param {number} cartId
   * @returns {Promise<void>}
   */
  async clearItems(cartId) {
    await pool.execute('DELETE FROM cart_items WHERE cart_id = ?', [cartId]);
  },

  /**
   * Run a function inside a transaction, passing a dedicated connection.
   * Commits on success, rolls back on any error.
   * @param {(conn: import('mysql2/promise').PoolConnection) => Promise<*>} work
   * @returns {Promise<*>}
   */
  async withTransaction(work) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  },
};

module.exports = CartModel;
