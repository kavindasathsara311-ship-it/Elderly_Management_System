const db = require('../config/db');
const AppError = require('../utils/AppError');

async function listCareRequirements({ patient_id, status, type } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (patient_id) {
    conditions.push(`cr.patient_id = $${idx++}`);
    params.push(Number(patient_id));
  }
  if (status) {
    conditions.push(`cr.status = $${idx++}`);
    params.push(status);
  }
  if (type) {
    conditions.push(`cr.type = $${idx++}`);
    params.push(type);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT cr.requirement_id,
            cr.report_id,
            cr.patient_id,
            cr.type,
            cr.description,
            cr.status,
            cr.created_at,
            mr.report_type,
            mr.report_date
     FROM care_requirement cr
     JOIN medical_report mr ON mr.report_id = cr.report_id
     ${whereClause}
     ORDER BY
       CASE cr.status WHEN 'active' THEN 0 ELSE 1 END,
       cr.requirement_id DESC`,
    params
  );

  return rows;
}

async function createCareRequirementInTx(client, { report_id, patient_id, type, description }) {
  const { rows } = await client.query(
    `INSERT INTO care_requirement (report_id, patient_id, type, description, status)
     VALUES ($1, $2, $3, $4, 'active')
     RETURNING *`,
    [report_id, patient_id, type, description.trim()]
  );
  return rows[0];
}

async function createCareRequirement(payload) {
  const reportCheck = await db.query(
    'SELECT report_id, patient_id FROM medical_report WHERE report_id = $1',
    [payload.report_id]
  );
  if (reportCheck.rows.length === 0) {
    throw new AppError('Medical report not found', 404);
  }
  const report = reportCheck.rows[0];
  if (payload.patient_id && Number(payload.patient_id) !== report.patient_id) {
    throw new AppError('patient_id does not match the medical report', 400);
  }

  return createCareRequirementInTx(db, {
    ...payload,
    patient_id: report.patient_id,
  });
}

async function stopCareRequirement(requirementId) {
  const existing = await db.query('SELECT * FROM care_requirement WHERE requirement_id = $1', [
    requirementId,
  ]);
  if (existing.rows.length === 0) {
    throw new AppError('Care requirement not found', 404);
  }
  if (existing.rows[0].status === 'stopped') {
    throw new AppError('Care requirement is already stopped', 400);
  }

  const { rows } = await db.query(
    `UPDATE care_requirement
     SET status = 'stopped'
     WHERE requirement_id = $1
     RETURNING *`,
    [requirementId]
  );
  return rows[0];
}

module.exports = {
  listCareRequirements,
  createCareRequirementInTx,
  createCareRequirement,
  stopCareRequirement,
};
