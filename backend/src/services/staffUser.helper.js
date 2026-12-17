const bcrypt = require('bcrypt');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 10;

/**
 * Creates a staff login account in app_user inside an existing transaction client.
 */
async function createStaffUser(client, { username, password, role }) {
  const existing = await client.query('SELECT user_id FROM app_user WHERE username = $1', [username]);
  if (existing.rows.length > 0) {
    throw new AppError(`Username "${username}" is already taken`, 409);
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const { rows } = await client.query(
    `INSERT INTO app_user (username, password_hash, role, is_active)
     VALUES ($1, $2, $3, TRUE)
     RETURNING user_id, username, role, is_active, created_at`,
    [username, passwordHash, role]
  );

  return rows[0];
}

/**
 * Updates active flag or password on an existing app_user inside a transaction client.
 */
async function updateStaffUser(client, userId, { is_active, password }) {
  const updates = [];
  const params = [];
  let idx = 1;

  if (typeof is_active === 'boolean') {
    updates.push(`is_active = $${idx++}`);
    params.push(is_active);
  }

  if (password) {
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    updates.push(`password_hash = $${idx++}`);
    params.push(passwordHash);
  }

  if (updates.length === 0) {
    return;
  }

  params.push(userId);
  await client.query(`UPDATE app_user SET ${updates.join(', ')} WHERE user_id = $${idx}`, params);
}

module.exports = {
  createStaffUser,
  updateStaffUser,
};
