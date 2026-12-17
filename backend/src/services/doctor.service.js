const db = require('../config/db');
const AppError = require('../utils/AppError');
const { createStaffUser, updateStaffUser } = require('./staffUser.helper');

async function listDoctors({ is_active } = {}) {
  const params = [];
  let whereClause = '';

  if (is_active === 'true' || is_active === 'false') {
    params.push(is_active === 'true');
    whereClause = 'WHERE u.is_active = $1';
  }

  const { rows } = await db.query(
    `SELECT d.doctor_id,
            d.user_id,
            d.name,
            d.specialization,
            d.phone,
            u.username,
            u.is_active,
            u.created_at
     FROM doctor d
     JOIN app_user u ON u.user_id = d.user_id
     ${whereClause}
     ORDER BY d.doctor_id DESC`,
    params
  );

  return rows;
}

async function getDoctorById(doctorId) {
  const { rows } = await db.query(
    `SELECT d.doctor_id,
            d.user_id,
            d.name,
            d.specialization,
            d.phone,
            u.username,
            u.is_active,
            u.created_at
     FROM doctor d
     JOIN app_user u ON u.user_id = d.user_id
     WHERE d.doctor_id = $1`,
    [doctorId]
  );

  if (rows.length === 0) {
    throw new AppError('Doctor not found', 404);
  }
  return rows[0];
}

async function createDoctor({ username, password, name, specialization, phone }) {
  return db.withTransaction(async (client) => {
    const user = await createStaffUser(client, {
      username: username.trim(),
      password,
      role: 'doctor',
    });

    const { rows } = await client.query(
      `INSERT INTO doctor (user_id, name, specialization, phone)
       VALUES ($1, $2, $3, $4)
       RETURNING doctor_id, user_id, name, specialization, phone`,
      [
        user.user_id,
        name.trim(),
        specialization ? specialization.trim() : null,
        phone ? phone.trim() : null,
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

async function updateDoctor(doctorId, { name, specialization, phone, is_active, password }) {
  return db.withTransaction(async (client) => {
    const existing = await client.query('SELECT * FROM doctor WHERE doctor_id = $1', [doctorId]);
    if (existing.rows.length === 0) {
      throw new AppError('Doctor not found', 404);
    }
    const current = existing.rows[0];

    await client.query(
      `UPDATE doctor
       SET name = $1,
           specialization = $2,
           phone = $3
       WHERE doctor_id = $4`,
      [
        name !== undefined ? name.trim() : current.name,
        specialization !== undefined ? (specialization ? specialization.trim() : null) : current.specialization,
        phone !== undefined ? (phone ? phone.trim() : null) : current.phone,
        doctorId,
      ]
    );

    await updateStaffUser(client, current.user_id, { is_active, password });

    const { rows } = await client.query(
      `SELECT d.doctor_id,
              d.user_id,
              d.name,
              d.specialization,
              d.phone,
              u.username,
              u.is_active,
              u.created_at
       FROM doctor d
       JOIN app_user u ON u.user_id = d.user_id
       WHERE d.doctor_id = $1`,
      [doctorId]
    );

    return rows[0];
  });
}

module.exports = {
  listDoctors,
  getDoctorById,
  createDoctor,
  updateDoctor,
};
