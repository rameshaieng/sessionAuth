'use strict';

/**
 * Express application assembly. Builds the middleware stack and mounts
 * routes, but does NOT start listening (see server.js). Kept listen-free
 * so it can be imported by tests.
 *
 * Middleware order matters:
 *   helmet → cors → morgan → cookie-parser → body parsers →
 *   session → routes → 404 → error handler
 */

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const config = require('./config/env');
const { session, sessionOptions } = require('./config/session');
const apiRoutes = require('./routes');
const { notFound } = require('./middlewares/notFound.middleware');
const { errorHandler } = require('./middlewares/error.middleware');

const app = express();

// Trust the first proxy so secure cookies work behind a reverse proxy in prod.
if (config.isProduction) {
  app.set('trust proxy', 1);
}

// Security headers.
app.use(helmet());

// CORS locked to the single frontend origin, with credentials so cookies flow.
app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept'],
  })
);

// Request logging.
app.use(morgan(config.isProduction ? 'combined' : 'dev'));

// Cookie + body parsing.
app.use(cookieParser());
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Static assets (public + uploaded files for future image support).
app.use('/public', express.static('public'));
app.use('/uploads', express.static('uploads'));

// Sessions (MySQL-backed).
app.use(session(sessionOptions));

// API routes.
app.use('/api', apiRoutes);

// 404 for unmatched routes, then the global error handler.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
