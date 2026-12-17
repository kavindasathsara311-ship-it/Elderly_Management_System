const db = require('../config/db');
const AppError = require('../utils/AppError');
const { COLOMBO_TODAY_SQL } = require('../utils/date');
const guardianService = require('./guardian.service');

async function listPatients({ search, status } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (status) {
    conditions.push(`p.status = $${idx++}`);
    params.push(status);
  }

  if (search && search.trim()) {
    conditions.push(
      `(p.name ILIKE $${idx} OR COALESCE(p.nic_no, '') ILIKE $${idx} OR COALESCE(p.room_no, '') ILIKE $${idx} OR g.name ILIKE $${idx})`
    );
    params.push(`%${search.trim()}%`);
    idx += 1;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT p.patient_id,
            p.guardian_id,
            p.name,
            p.date_of_birth,
            p.gender,
            p.nic_no,
            p.room_no,
            p.admission_date,
            p.status,
            p.created_at,
            g.name AS guardian_name,
            g.phone AS guardian_phone,
            g.email AS guardian_email,
            g.relationship AS guardian_relationship
     FROM patient p
     JOIN guardian g ON g.guardian_id = p.guardian_id
     ${whereClause}
     ORDER BY
       CASE p.status WHEN 'awaiting_checkup' THEN 0 WHEN 'active' THEN 1 ELSE 2 END,
       p.patient_id DESC`,
    params
  );

  return rows;
}

async function getPatientById(patientId) {
  const { rows } = await db.query(
    `SELECT p.patient_id,
            p.guardian_id,
            p.name,
            p.date_of_birth,
            p.gender,
            p.nic_no,
            p.room_no,
            p.admission_date,
            p.status,
            p.created_at,
            g.name AS guardian_name,
            g.phone AS guardian_phone,
            g.email AS guardian_email,
            g.relationship AS guardian_relationship,
            g.address AS guardian_address
     FROM patient p
     JOIN guardian g ON g.guardian_id = p.guardian_id
     WHERE p.patient_id = $1`,
    [patientId]
  );

  if (rows.length === 0) {
    throw new AppError('Patient not found', 404);
  }

  const patient = rows[0];

  const [allocRes, rxCountRes, reqCountRes] = await Promise.all([
    db.query(
      `SELECT a.allocation_id, a.alloc_date, a.nurse_id, n.name AS nurse_name, n.shift
       FROM allocation a
       JOIN nurse n ON n.nurse_id = a.nurse_id
       WHERE a.patient_id = $1 AND a.alloc_date = ${COLOMBO_TODAY_SQL}`,
      [patientId]
    ),
    db.query(
      `SELECT COUNT(*)::int AS active_prescriptions
       FROM prescription
       WHERE patient_id = $1 AND status = 'active'`,
      [patientId]
    ),
    db.query(
      `SELECT COUNT(*)::int AS active_requirements
       FROM care_requirement
       WHERE patient_id = $1 AND status = 'active'`,
      [patientId]
    ),
  ]);

  return {
    ...patient,
    today_allocation: allocRes.rows[0] || null,
    active_prescriptions_count: rxCountRes.rows[0].active_prescriptions,
    active_requirements_count: reqCountRes.rows[0].active_requirements,
  };
}

async function admitPatient(payload) {
  return db.withTransaction(async (client) => {
    let guardianId = payload.guardian_id ? Number(payload.guardian_id) : null;

    if (guardianId) {
      const guardianCheck = await client.query(
        'SELECT guardian_id FROM guardian WHERE guardian_id = $1',
        [guardianId]
      );
      if (guardianCheck.rows.length === 0) {
        throw new AppError('Selected guardian does not exist', 404);
      }
    } else if (payload.guardian) {
      const createdGuardian = await guardianService.createGuardian(payload.guardian, client);
      guardianId = createdGuardian.guardian_id;
    } else {
      throw new AppError('Either guardian_id or guardian details must be provided', 400);
    }

    const { rows } = await client.query(
      `INSERT INTO patient (
         guardian_id, name, date_of_birth, gender, nic_no, room_no, admission_date, status
       )
       VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::date, ${COLOMBO_TODAY_SQL}), 'awaiting_checkup')
       RETURNING patient_id`,
      [
        guardianId,
        payload.name.trim(),
        payload.date_of_birth,
        payload.gender || null,
        payload.nic_no ? payload.nic_no.trim() : null,
        payload.room_no ? payload.room_no.trim() : null,
        payload.admission_date || null,
      ]
    );

    const patientId = rows[0].patient_id;
    const fullResult = await client.query(
      `SELECT p.*,
              g.name AS guardian_name,
              g.phone AS guardian_phone,
              g.email AS guardian_email,
              g.relationship AS guardian_relationship
       FROM patient p
       JOIN guardian g ON g.guardian_id = p.guardian_id
       WHERE p.patient_id = $1`,
      [patientId]
    );

    return fullResult.rows[0];
  });
}

async function updatePatient(patientId, payload) {
  const existing = await db.query('SELECT * FROM patient WHERE patient_id = $1', [patientId]);
  if (existing.rows.length === 0) {
    throw new AppError('Patient not found', 404);
  }
  const current = existing.rows[0];

  if (payload.guardian_id !== undefined) {
    const guardianCheck = await db.query('SELECT guardian_id FROM guardian WHERE guardian_id = $1', [
      payload.guardian_id,
    ]);
    if (guardianCheck.rows.length === 0) {
      throw new AppError('Selected guardian does not exist', 404);
    }
  }

  const { rows } = await db.query(
    `UPDATE patient
     SET guardian_id = $1,
         name = $2,
         date_of_birth = $3,
         gender = $4,
         nic_no = $5,
         room_no = $6,
         status = $7
     WHERE patient_id = $8
     RETURNING *`,
    [
      payload.guardian_id !== undefined ? payload.guardian_id : current.guardian_id,
      payload.name !== undefined ? payload.name.trim() : current.name,
      payload.date_of_birth !== undefined ? payload.date_of_birth : current.date_of_birth,
      payload.gender !== undefined ? payload.gender : current.gender,
      payload.nic_no !== undefined ? (payload.nic_no ? payload.nic_no.trim() : null) : current.nic_no,
      payload.room_no !== undefined ? (payload.room_no ? payload.room_no.trim() : null) : current.room_no,
      payload.status !== undefined ? payload.status : current.status,
      patientId,
    ]
  );

  return rows[0];
}

module.exports = {
  listPatients,
  getPatientById,
  admitPatient,
  updatePatient,
};
