const env = require('../config/env');
const { sendError } = require('../utils/response');

function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors || null;

  // Map common PostgreSQL constraint/data errors to clean HTTP responses
  if (err.code === '23505') {
    statusCode = 409;
    message = 'Duplicate record violates a unique constraint';
    errors = err.detail ? [{ message: err.detail }] : null;
  } else if (err.code === '23503') {
    statusCode = 400;
    message = 'Referenced record does not exist';
    errors = err.detail ? [{ message: err.detail }] : null;
  } else if (err.code === '23514') {
    statusCode = 400;
    message = 'Input violates database validation rules';
    errors = err.detail ? [{ message: err.detail }] : null;
  } else if (err.code === '22P02') {
    statusCode = 400;
    message = 'Invalid identifier or input format';
  }

  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = err.name === 'TokenExpiredError' ? 'Authentication token has expired' : 'Invalid authentication token';
  }

  if (statusCode >= 500) {
    console.error('Unhandled server error:', err);
    if (env.nodeEnv === 'production') {
      message = 'Internal server error';
      errors = null;
    }
  }

  return sendError(res, { statusCode, message, errors });
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
