const jwt = require('jsonwebtoken');
const env = require('../config/env');
const db = require('../config/db');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Verifies Bearer JWT token and attaches trusted user context (including doctor_id / nurse_id) to req.user.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('Authentication required', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError('Authentication token missing', 401);
  }

  const decoded = jwt.verify(token, env.jwt.secret);

  const { rows } = await db.query(
    `SELECT u.user_id,
            u.username,
            u.role,
            u.is_active,
            d.doctor_id,
            d.name AS doctor_name,
            n.nurse_id,
            n.name AS nurse_name
     FROM app_user u
     LEFT JOIN doctor d ON d.user_id = u.user_id
     LEFT JOIN nurse n ON n.user_id = u.user_id
     WHERE u.user_id = $1`,
    [decoded.user_id]
  );

  const user = rows[0];
  if (!user) {
    throw new AppError('User account no longer exists', 401);
  }

  if (!user.is_active) {
    throw new AppError('User account is inactive', 403);
  }

  req.user = {
    user_id: user.user_id,
    username: user.username,
    role: user.role,
    doctor_id: user.doctor_id || decoded.doctor_id || null,
    nurse_id: user.nurse_id || decoded.nurse_id || null,
    name: user.doctor_name || user.nurse_name || user.username,
  };

  next();
});

/**
 * Restricts route access to specified roles.
 */
function authorizeRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles,
};
