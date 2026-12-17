const db = require('../config/db');
const AppError = require('../utils/AppError');
const { COLOMBO_TODAY_SQL } = require('../utils/date');
const { generateTodayLogsForPrescription } = require('./medicineLogGenerator.helper');

async function listPrescriptions({ patient_id, status } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (patient_id) {
    conditions.push(`pr.patient_id = $${idx++}`);
    params.push(Number(patient_id));
  }
  if (status) {
    conditions.push(`pr.status = $${idx++}`);
    params.push(status);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT pr.prescription_id,
            pr.report_id,
            pr.patient_id,
            pr.medicine_id,
            m.name AS medicine_name,
            m.unit AS medicine_unit,
            pr.dosage,
            pr.dose_times,
            pr.instructions,
            pr.start_date,
            pr.end_date,
            pr.status,
            mr.report_type,
            mr.report_date
     FROM prescription pr
     JOIN medicine m ON m.medicine_id = pr.medicine_id
     JOIN medical_report mr ON mr.report_id = pr.report_id
     ${whereClause}
     ORDER BY
       CASE pr.status WHEN 'active' THEN 0 ELSE 1 END,
       pr.prescription_id DESC`,
    params
  );

  return rows;
}

async function createPrescriptionInTx(client, payload) {
  const { report_id, patient_id, medicine_id, dosage, dose_times, instructions, start_date, end_date } = payload;

  const medCheck = await client.query('SELECT medicine_id FROM medicine WHERE medicine_id = $1', [medicine_id]);
  if (medCheck.rows.length === 0) {
    throw new AppError(`Medicine #${medicine_id} does not exist`, 404);
  }

  const { rows } = await client.query(
    `INSERT INTO prescription (
       report_id, patient_id, medicine_id, dosage, dose_times, instructions, start_date, end_date, status
     )
     VALUES (
       $1, $2, $3, $4, $5::time[], $6, COALESCE($7::date, ${COLOMBO_TODAY_SQL}), $8::date, 'active'
     )
     RETURNING *`,
    [
      report_id,
      patient_id,
      medicine_id,
      dosage.trim(),
      dose_times,
      instructions ? instructions.trim() : null,
      start_date || null,
      end_date || null,
    ]
  );

  const prescription = rows[0];
  await generateTodayLogsForPrescription(client, prescription.prescription_id, patient_id);

  const enriched = await client.query(
    `SELECT pr.*, m.name AS medicine_name, m.unit AS medicine_unit
     FROM prescription pr
     JOIN medicine m ON m.medicine_id = pr.medicine_id
     WHERE pr.prescription_id = $1`,
    [prescription.prescription_id]
  );

  return enriched.rows[0];
}

async function createPrescription(payload) {
  return db.withTransaction(async (client) => {
    const reportCheck = await client.query(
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

    return createPrescriptionInTx(client, {
      ...payload,
      patient_id: report.patient_id,
    });
  });
}

async function stopPrescription(prescriptionId) {
  return db.withTransaction(async (client) => {
    const existing = await client.query('SELECT * FROM prescription WHERE prescription_id = $1', [
      prescriptionId,
    ]);
    if (existing.rows.length === 0) {
      throw new AppError('Prescription not found', 404);
    }

    const current = existing.rows[0];
    if (current.status === 'stopped') {
      throw new AppError('Prescription is already stopped', 400);
    }

    const { rows } = await client.query(
      `UPDATE prescription
       SET status = 'stopped',
           end_date = GREATEST(start_date, ${COLOMBO_TODAY_SQL})
       WHERE prescription_id = $1
       RETURNING *`,
      [prescriptionId]
    );

    // Requirement 3: remove today's pending medicine_log rows for this stopped prescription
    const deletedLogs = await client.query(
      `DELETE FROM medicine_log ml
       USING allocation a
       WHERE ml.allocation_id = a.allocation_id
         AND ml.prescription_id = $1
         AND a.alloc_date = ${COLOMBO_TODAY_SQL}
         AND ml.status = 'pending'
       RETURNING ml.med_log_id`,
      [prescriptionId]
    );

    return {
      ...rows[0],
      removed_today_pending_logs: deletedLogs.rowCount,
    };
  });
}

module.exports = {
  listPrescriptions,
  createPrescriptionInTx,
  createPrescription,
  stopPrescription,
};
