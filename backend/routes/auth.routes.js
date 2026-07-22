'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');

const AuthController = require('../controllers/auth.controller');
const { registerValidator, loginValidator } = require('../validators/auth.validator');
const { validate } = require('../middlewares/validate.middleware');
const asyncHandler = require('../utils/asyncHandler');
const config = require('../config/env');

const router = express.Router();

/**
 * Brute-force protection for login. Counts failed + successful attempts per IP
 * within the configured window.
 */
const loginLimiter = rateLimit({
  windowMs: config.security.loginRateWindowMin * 60 * 1000,
  max: config.security.loginRateMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again later.',
  },
});

router.post('/register', registerValidator, validate, asyncHandler(AuthController.register));
router.post('/login', loginLimiter, loginValidator, validate, asyncHandler(AuthController.login));
router.post('/logout', asyncHandler(AuthController.logout));
router.get('/me', asyncHandler(AuthController.me));

module.exports = router;
