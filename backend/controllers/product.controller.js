'use strict';

const ProductService = require('../services/product.service');
const ApiResponse = require('../utils/ApiResponse');

const ProductController = {
  /**
   * GET /api/products
   */
  async list(req, res) {
    const result = await ProductService.list(req.query);
    return ApiResponse.ok(res, 'Products fetched', result);
  },

  /**
   * GET /api/products/:id
   */
  async getById(req, res) {
    const product = await ProductService.getById(req.params.id);
    return ApiResponse.ok(res, 'Product fetched', { product });
  },
};

module.exports = ProductController;
