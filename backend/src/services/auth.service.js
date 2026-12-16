const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');
const env = require('../config/env');
const AppError = require('../utils/AppError');

/**
 * Authenticates a user by username and password and issues a signed JWT.
 */
async function login(username, password) {
  const { rows } = await db.query(
    `SELECT u.user_id,
            u.username,
            u.password_hash,
            u.role,
            u.is_active,
            d.doctor_id,
            d.name AS doctor_name,
            d.specialization,
            n.nurse_id,
            n.name AS nurse_name,
            n.shift
     FROM app_user u
     LEFT JOIN doctor d ON d.user_id = u.user_id
     LEFT JOIN nurse n ON n.user_id = u.user_id
     WHERE u.username = $1`,
    [username]
  );

  const user = rows[0];
  if (!user) {
    throw new AppError('Invalid username or password', 401);
  }

  if (!user.is_active) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403);
  }

  // Guard against placeholder hashes that are not valid bcrypt strings
  if (!user.password_hash || !user.password_hash.startsWith('$2')) {
    throw new AppError('Invalid username or password', 401);
  }

  const isMatch = await bcrypt.compare(password, user.password_hash);
  if (!isMatch) {
    throw new AppError('Invalid username or password', 401);
  }

  const payload = {
    user_id: user.user_id,
    username: user.username,
    role: user.role,
    doctor_id: user.doctor_id || null,
    nurse_id: user.nurse_id || null,
  };

  const token = jwt.sign(payload, env.jwt.secret, { expiresIn: env.jwt.expiresIn });

  return {
    token,
    user: {
      user_id: user.user_id,
      username: user.username,
      role: user.role,
      doctor_id: user.doctor_id || null,
      nurse_id: user.nurse_id || null,
      name: user.doctor_name || user.nurse_name || user.username,
      specialization: user.specialization || null,
      shift: user.shift || null,
    },
  };
}

/**
 * Returns full profile details for the authenticated user.
 */
async function getProfile(userId) {
  const { rows } = await db.query(
    `SELECT u.user_id,
            u.username,
            u.role,
            u.is_active,
            u.created_at,
            d.doctor_id,
            d.name AS doctor_name,
            d.specialization,
            d.phone AS doctor_phone,
            n.nurse_id,
            n.name AS nurse_name,
            n.phone AS nurse_phone,
            n.shift,
            n.is_available
     FROM app_user u
     LEFT JOIN doctor d ON d.user_id = u.user_id
     LEFT JOIN nurse n ON n.user_id = u.user_id
     WHERE u.user_id = $1`,
    [userId]
  );

  const user = rows[0];
  if (!user) {
    throw new AppError('User not found', 404);
  }

  return {
    user_id: user.user_id,
    username: user.username,
    role: user.role,
    is_active: user.is_active,
    created_at: user.created_at,
    doctor_id: user.doctor_id || null,
    nurse_id: user.nurse_id || null,
    name: user.doctor_name || user.nurse_name || user.username,
    specialization: user.specialization || null,
    shift: user.shift || null,
    phone: user.doctor_phone || user.nurse_phone || null,
    is_available: user.is_available ?? null,
  };
}

module.exports = {
  login,
  getProfile,
};
