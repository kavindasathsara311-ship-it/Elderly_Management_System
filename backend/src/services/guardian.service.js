const db = require('../config/db');
const AppError = require('../utils/AppError');

async function listGuardians({ search } = {}) {
  const params = [];
  let whereClause = '';

  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    whereClause = `WHERE g.name ILIKE $1 OR g.phone ILIKE $1 OR COALESCE(g.email, '') ILIKE $1`;
  }

  const { rows } = await db.query(
    `SELECT g.guardian_id,
            g.name,
            g.phone,
            g.email,
            g.relationship,
            g.address,
            COUNT(p.patient_id)::int AS patient_count
     FROM guardian g
     LEFT JOIN patient p ON p.guardian_id = g.guardian_id
     ${whereClause}
     GROUP BY g.guardian_id
     ORDER BY g.guardian_id DESC`,
    params
  );
  return rows;
}

async function getGuardianById(guardianId) {
  const { rows } = await db.query(
    `SELECT guardian_id, name, phone, email, relationship, address
     FROM guardian
     WHERE guardian_id = $1`,
    [guardianId]
  );

  if (rows.length === 0) {
    throw new AppError('Guardian not found', 404);
  }

  const patientsResult = await db.query(
    `SELECT patient_id, name, room_no, status, admission_date
     FROM patient
     WHERE guardian_id = $1
     ORDER BY patient_id DESC`,
    [guardianId]
  );

  return {
    ...rows[0],
    patients: patientsResult.rows,
  };
}

async function createGuardian({ name, phone, email, relationship, address }, client = null) {
  const executor = client || db;
  const { rows } = await executor.query(
    `INSERT INTO guardian (name, phone, email, relationship, address)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING guardian_id, name, phone, email, relationship, address`,
    [name.trim(), phone.trim(), email ? email.trim() : null, relationship ? relationship.trim() : null, address ? address.trim() : null]
  );
  return rows[0];
}

async function updateGuardian(guardianId, { name, phone, email, relationship, address }) {
  const existing = await db.query('SELECT guardian_id FROM guardian WHERE guardian_id = $1', [guardianId]);
  if (existing.rows.length === 0) {
    throw new AppError('Guardian not found', 404);
  }

  const { rows } = await db.query(
    `UPDATE guardian
     SET name = COALESCE($1, name),
         phone = COALESCE($2, phone),
         email = $3,
         relationship = $4,
         address = $5
     WHERE guardian_id = $6
     RETURNING guardian_id, name, phone, email, relationship, address`,
    [
      name !== undefined ? name.trim() : null,
      phone !== undefined ? phone.trim() : null,
      email !== undefined ? (email ? email.trim() : null) : null,
      relationship !== undefined ? (relationship ? relationship.trim() : null) : null,
      address !== undefined ? (address ? address.trim() : null) : null,
      guardianId,
    ]
  );
  return rows[0];
}

module.exports = {
  listGuardians,
  getGuardianById,
  createGuardian,
  updateGuardian,
};
