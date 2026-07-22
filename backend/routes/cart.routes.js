'use strict';

const express = require('express');

const CartController = require('../controllers/cart.controller');
const {
  addToCartValidator,
  updateCartValidator,
  removeCartItemValidator,
} = require('../validators/cart.validator');
const { validate } = require('../middlewares/validate.middleware');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

// Cart endpoints are open to guests and users alike; the service decides
// whether to read/write the session cart or the DB cart.
router.get('/', asyncHandler(CartController.getCart));
router.post('/', addToCartValidator, validate, asyncHandler(CartController.addItem));
router.put('/:id', updateCartValidator, validate, asyncHandler(CartController.updateItem));
router.delete('/:id', removeCartItemValidator, validate, asyncHandler(CartController.removeItem));
router.delete('/', asyncHandler(CartController.clearCart));

module.exports = router;
