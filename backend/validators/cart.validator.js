'use strict';

/**
 * express-validator chains for cart endpoints.
 */

const { body, param } = require('express-validator');

const addToCartValidator = [
  body('product_id').notEmpty().withMessage('product_id is required').isInt({ gt: 0 }).withMessage('Invalid product_id'),
  body('quantity')
    .optional()
    .isInt({ gt: 0, lt: 1000 })
    .withMessage('Quantity must be a positive integer'),
];

const updateCartValidator = [
  param('id').isInt({ gt: 0 }).withMessage('Invalid product id'),
  body('quantity').notEmpty().withMessage('quantity is required').isInt({ gt: 0, lt: 1000 }).withMessage('Quantity must be a positive integer'),
];

const removeCartItemValidator = [param('id').isInt({ gt: 0 }).withMessage('Invalid product id')];

module.exports = { addToCartValidator, updateCartValidator, removeCartItemValidator };
