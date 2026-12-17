const db = require('../config/db');
const AppError = require('../utils/AppError');
const { createStaffUser, updateStaffUser } = require('./staffUser.helper');

async function listNurses({ shift, is_available, is_active } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (shift) {
    conditions.push(`n.shift = $${idx++}`);
    params.push(shift);
  }
  if (is_available === 'true' || is_available === 'false') {
    conditions.push(`n.is_available = $${idx++}`);
    params.push(is_available === 'true');
  }
  if (is_active === 'true' || is_active === 'false') {
    conditions.push(`u.is_active = $${idx++}`);
    params.push(is_active === 'true');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT n.nurse_id,
            n.user_id,
            n.name,
            n.phone,
            n.shift,
            n.is_available,
            u.username,
            u.is_active,
            u.created_at
     FROM nurse n
     JOIN app_user u ON u.user_id = n.user_id
     ${whereClause}
     ORDER BY n.nurse_id DESC`,
    params
  );

  return rows;
}

async function getNurseById(nurseId) {
  const { rows } = await db.query(
    `SELECT n.nurse_id,
            n.user_id,
            n.name,
            n.phone,
            n.shift,
            n.is_available,
            u.username,
            u.is_active,
            u.created_at
     FROM nurse n
     JOIN app_user u ON u.user_id = n.user_id
     WHERE n.nurse_id = $1`,
    [nurseId]
  );

  if (rows.length === 0) {
    throw new AppError('Nurse not found', 404);
  }
  return rows[0];
}

async function createNurse({ username, password, name, phone, shift, is_available }) {
  return db.withTransaction(async (client) => {
    const user = await createStaffUser(client, {
      username: username.trim(),
      password,
      role: 'nurse',
    });

    const { rows } = await client.query(
      `INSERT INTO nurse (user_id, name, phone, shift, is_available)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING nurse_id, user_id, name, phone, shift, is_available`,
      [
        user.user_id,
        name.trim(),
        phone ? phone.trim() : null,
        shift || 'day',
        typeof is_available === 'boolean' ? is_available : true,
      ]
    );

    return {
      ...rows[0],
      username: user.username,
      is_active: user.is_active,
      created_at: user.created_at,
    };
  });
}

async function updateNurse(nurseId, { name, phone, shift, is_available, is_active, password }) {
  return db.withTransaction(async (client) => {
    const existing = await client.query('SELECT * FROM nurse WHERE nurse_id = $1', [nurseId]);
    if (existing.rows.length === 0) {
      throw new AppError('Nurse not found', 404);
    }
    const current = existing.rows[0];

    await client.query(
      `UPDATE nurse
       SET name = $1,
           phone = $2,
           shift = $3,
           is_available = $4
       WHERE nurse_id = $5`,
      [
        name !== undefined ? name.trim() : current.name,
        phone !== undefined ? (phone ? phone.trim() : null) : current.phone,
        shift !== undefined ? shift : current.shift,
        typeof is_available === 'boolean' ? is_available : current.is_available,
        nurseId,
      ]
    );

    await updateStaffUser(client, current.user_id, { is_active, password });

    const { rows } = await client.query(
      `SELECT n.nurse_id,
              n.user_id,
              n.name,
              n.phone,
              n.shift,
              n.is_available,
              u.username,
              u.is_active,
              u.created_at
       FROM nurse n
       JOIN app_user u ON u.user_id = n.user_id
       WHERE n.nurse_id = $1`,
      [nurseId]
    );

    return rows[0];
  });
}

module.exports = {
  listNurses,
  getNurseById,
  createNurse,
  updateNurse,
};
