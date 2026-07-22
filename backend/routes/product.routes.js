'use strict';

const express = require('express');

const ProductController = require('../controllers/product.controller');
const asyncHandler = require('../utils/asyncHandler');

const router = express.Router();

router.get('/', asyncHandler(ProductController.list));
router.get('/:id', asyncHandler(ProductController.getById));

module.exports = router;
