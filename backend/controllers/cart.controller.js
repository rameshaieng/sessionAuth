'use strict';

/**
 * Cart controllers — thin HTTP glue over cart.service.js. Works for both
 * guests (session cart) and authenticated users (DB cart); the service
 * decides which based on the session.
 */

const CartService = require('../services/cart.service');
const ApiResponse = require('../utils/ApiResponse');

const CartController = {
  /**
   * GET /api/cart
   */
  async getCart(req, res) {
    const cart = await CartService.getCart(req);
    return ApiResponse.ok(res, 'Cart fetched', cart);
  },

  /**
   * POST /api/cart  { product_id, quantity? }
   */
  async addItem(req, res) {
    const productId = parseInt(req.body.product_id, 10);
    const quantity = req.body.quantity ? parseInt(req.body.quantity, 10) : 1;
    const cart = await CartService.addToCart(req, productId, quantity);
    return ApiResponse.ok(res, 'Item added to cart', cart);
  },

  /**
   * PUT /api/cart/:id  { quantity }   (:id is the product_id)
   */
  async updateItem(req, res) {
    const productId = parseInt(req.params.id, 10);
    const quantity = parseInt(req.body.quantity, 10);
    const cart = await CartService.updateQuantity(req, productId, quantity);
    return ApiResponse.ok(res, 'Cart updated', cart);
  },

  /**
   * DELETE /api/cart/:id   (:id is the product_id)
   */
  async removeItem(req, res) {
    const productId = parseInt(req.params.id, 10);
    const cart = await CartService.removeItem(req, productId);
    return ApiResponse.ok(res, 'Item removed from cart', cart);
  },

  /**
   * DELETE /api/cart
   */
  async clearCart(req, res) {
    const cart = await CartService.clearCart(req);
    return ApiResponse.ok(res, 'Cart cleared', cart);
  },
};

module.exports = CartController;
