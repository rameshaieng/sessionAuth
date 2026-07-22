'use strict';

/**
 * Product business logic: listing with pagination/filters and single fetch.
 */

const ProductModel = require('../models/product.model');
const ApiError = require('../utils/ApiError');

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;

const ProductService = {
  /**
   * List products with sanitized pagination + optional filters.
   * @param {{category?:string,q?:string,page?:string|number,limit?:string|number}} query
   * @returns {Promise<{items:object[],pagination:object}>}
   */
  async list(query) {
    const page = Math.max(DEFAULT_PAGE, parseInt(query.page, 10) || DEFAULT_PAGE);
    const limit = Math.min(MAX_LIMIT, Math.max(1, parseInt(query.limit, 10) || DEFAULT_LIMIT));
    const offset = (page - 1) * limit;

    const category = query.category ? String(query.category).trim() : undefined;
    const q = query.q ? String(query.q).trim() : undefined;

    const [items, total] = await Promise.all([
      ProductModel.findAll({ category, q, limit, offset }),
      ProductModel.count({ category, q }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },

  /**
   * Fetch a single product or throw 404.
   * @param {number|string} id
   * @returns {Promise<object>}
   */
  async getById(id) {
    const productId = parseInt(id, 10);
    if (!Number.isInteger(productId) || productId <= 0) {
      throw ApiError.badRequest('Invalid product id');
    }
    const product = await ProductModel.findById(productId);
    if (!product) {
      throw ApiError.notFound('Product not found');
    }
    return product;
  },
};

module.exports = ProductService;
