'use strict';

/**
 * express-validator chains for auth endpoints.
 * Rules mirror the frontend validators and the password policy in the design doc.
 */

const { body } = require('express-validator');

const PASSWORD_POLICY =
  'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character';

const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const registerValidator = [
  body('first_name')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name is too long'),

  body('last_name')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name is too long'),

  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Enter a valid email address')
    .normalizeEmail()
    .isLength({ max: 255 })
    .withMessage('Email is too long'),

  body('mobile')
    .trim()
    .notEmpty()
    .withMessage('Mobile number is required')
    .matches(/^[0-9]{10,15}$/)
    .withMessage('Enter a valid mobile number (10–15 digits)'),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
    .matches(strongPassword)
    .withMessage(PASSWORD_POLICY),
];

const loginValidator = [
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Enter a valid email address')
    .normalizeEmail(),

  body('password').notEmpty().withMessage('Password is required'),

  body('rememberMe').optional().isBoolean().withMessage('rememberMe must be a boolean'),
];

module.exports = { registerValidator, loginValidator };
