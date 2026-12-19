const db = require('../config/db');
const AppError = require('../utils/AppError');
const { COLOMBO_NOW_SQL, COLOMBO_TODAY_SQL } = require('../utils/date');
const { verifyNurseAllocationToday } = require('./nurseAccess.helper');

async function listMedicineLogs({ allocation_id, patient_id, date, status }, currentUser) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (currentUser.role === 'nurse') {
    conditions.push(`a.nurse_id = $${idx++}`);
    params.push(currentUser.nurse_id);
    conditions.push(`a.alloc_date = ${COLOMBO_TODAY_SQL}`);
  }

  if (allocation_id) {
    conditions.push(`ml.allocation_id = $${idx++}`);
    params.push(Number(allocation_id));
  }
  if (patient_id) {
    conditions.push(`a.patient_id = $${idx++}`);
    params.push(Number(patient_id));
  }
  if (date) {
    conditions.push(`a.alloc_date = $${idx++}::date`);
    params.push(date);
  }
  if (status) {
    conditions.push(`ml.status = $${idx++}`);
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT ml.med_log_id,
            ml.allocation_id,
            ml.prescription_id,
            ml.scheduled_time,
            ml.status,
            ml.given_at,
            ml.reason,
            a.patient_id,
            a.nurse_id,
            a.alloc_date,
            p.name AS patient_name,
            p.room_no,
            n.name AS nurse_name,
            pr.dosage,
            pr.instructions,
            m.name AS medicine_name,
            m.unit AS medicine_unit
     FROM medicine_log ml
     JOIN allocation a ON a.allocation_id = ml.allocation_id
     JOIN patient p ON p.patient_id = a.patient_id
     JOIN nurse n ON n.nurse_id = a.nurse_id
     JOIN prescription pr ON pr.prescription_id = ml.prescription_id
     JOIN medicine m ON m.medicine_id = pr.medicine_id
     ${whereClause}
     ORDER BY a.alloc_date DESC, ml.scheduled_time ASC, ml.med_log_id ASC`,
    params
  );

  return rows;
}

async function updateMedicineLogStatus(medLogId, nurseId, { status, reason }) {
  const existing = await db.query(
    `SELECT ml.med_log_id, ml.allocation_id, ml.status, a.patient_id
     FROM medicine_log ml
     JOIN allocation a ON a.allocation_id = ml.allocation_id
     WHERE ml.med_log_id = $1`,
    [medLogId]
  );

  if (existing.rows.length === 0) {
    throw new AppError('Medicine log entry not found', 404);
  }

  const logEntry = existing.rows[0];
  await verifyNurseAllocationToday({
    nurseId,
    allocationId: logEntry.allocation_id,
  });

  if ((status === 'missed' || status === 'refused') && (!reason || !reason.trim())) {
    throw new AppError(`A reason is required when marking a medicine as ${status}`, 400);
  }

  const { rows } = await db.query(
    `UPDATE medicine_log
     SET status = $1::varchar,
         given_at = CASE WHEN $1::text = 'given' THEN ${COLOMBO_NOW_SQL} ELSE NULL END,
         reason = $2
     WHERE med_log_id = $3
     RETURNING *`,
    [status, reason ? reason.trim() : null, medLogId]
  );

  return rows[0];
}

/**
 * Marks today's pending medicine_log rows as 'missed' when more than 2 hours past scheduled_time (Asia/Colombo).
 */
async function markOverdueAsMissed() {
  const { rows } = await db.query(
    `UPDATE medicine_log ml
     SET status = 'missed',
         reason = COALESCE(NULLIF(ml.reason, ''), 'Auto-marked missed: more than 2 hours past scheduled time')
     FROM allocation a
     WHERE ml.allocation_id = a.allocation_id
       AND a.alloc_date = ${COLOMBO_TODAY_SQL}
       AND ml.status = 'pending'
       AND (a.alloc_date + ml.scheduled_time) <= (${COLOMBO_NOW_SQL} - INTERVAL '2 hours')
     RETURNING ml.med_log_id, ml.allocation_id, a.patient_id, ml.scheduled_time`
  );

  return rows;
}

module.exports = {
  listMedicineLogs,
  updateMedicineLogStatus,
  markOverdueAsMissed,
};
