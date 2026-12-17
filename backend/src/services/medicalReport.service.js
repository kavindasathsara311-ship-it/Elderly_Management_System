const db = require('../config/db');
const AppError = require('../utils/AppError');
const { COLOMBO_TODAY_SQL } = require('../utils/date');
const { createPrescriptionInTx } = require('./prescription.service');
const { createCareRequirementInTx } = require('./careRequirement.service');
const notificationService = require('./notification.service');

async function listReports({ patient_id, report_type } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (patient_id) {
    conditions.push(`mr.patient_id = $${idx++}`);
    params.push(Number(patient_id));
  }
  if (report_type) {
    conditions.push(`mr.report_type = $${idx++}`);
    params.push(report_type);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT mr.report_id,
            mr.patient_id,
            p.name AS patient_name,
            p.room_no,
            mr.doctor_id,
            d.name AS doctor_name,
            d.specialization AS doctor_specialization,
            mr.report_type,
            mr.report_date,
            mr.diagnosis,
            mr.notes,
            mr.created_at
     FROM medical_report mr
     JOIN patient p ON p.patient_id = mr.patient_id
     JOIN doctor d ON d.doctor_id = mr.doctor_id
     ${whereClause}
     ORDER BY mr.report_date DESC, mr.report_id DESC`,
    params
  );

  return rows;
}

async function getReportById(reportId) {
  const { rows } = await db.query(
    `SELECT mr.*,
            p.name AS patient_name,
            p.room_no,
            p.status AS patient_status,
            d.name AS doctor_name,
            d.specialization AS doctor_specialization
     FROM medical_report mr
     JOIN patient p ON p.patient_id = mr.patient_id
     JOIN doctor d ON d.doctor_id = mr.doctor_id
     WHERE mr.report_id = $1`,
    [reportId]
  );

  if (rows.length === 0) {
    throw new AppError('Medical report not found', 404);
  }

  const [rxRes, reqRes] = await Promise.all([
    db.query(
      `SELECT pr.*, m.name AS medicine_name, m.unit AS medicine_unit
       FROM prescription pr
       JOIN medicine m ON m.medicine_id = pr.medicine_id
       WHERE pr.report_id = $1
       ORDER BY pr.prescription_id ASC`,
      [reportId]
    ),
    db.query(
      `SELECT *
       FROM care_requirement
       WHERE report_id = $1
       ORDER BY requirement_id ASC`,
      [reportId]
    ),
  ]);

  return {
    ...rows[0],
    prescriptions: rxRes.rows,
    care_requirements: reqRes.rows,
  };
}

/**
 * Creates a medical report along with nested prescriptions and care requirements.
 * doctor_id MUST come from the authenticated JWT user, never from req.body.
 */
async function createReport(doctorId, payload) {
  if (!doctorId) {
    throw new AppError('Only registered doctors can create medical reports', 403);
  }

  const {
    patient_id,
    report_type,
    report_date,
    diagnosis,
    notes,
    prescriptions = [],
    care_requirements = [],
  } = payload;

  const created = await db.withTransaction(async (client) => {
    const patRes = await client.query('SELECT patient_id, status FROM patient WHERE patient_id = $1', [
      patient_id,
    ]);
    if (patRes.rows.length === 0) {
      throw new AppError('Patient not found', 404);
    }

    const reportRes = await client.query(
      `INSERT INTO medical_report (patient_id, doctor_id, report_type, report_date, diagnosis, notes)
       VALUES ($1, $2, $3, COALESCE($4::date, ${COLOMBO_TODAY_SQL}), $5, $6)
       RETURNING *`,
      [
        patient_id,
        doctorId,
        report_type,
        report_date || null,
        diagnosis ? diagnosis.trim() : null,
        notes ? notes.trim() : null,
      ]
    );
    const report = reportRes.rows[0];

    const createdPrescriptions = [];
    for (const rx of prescriptions) {
      const insertedRx = await createPrescriptionInTx(client, {
        report_id: report.report_id,
        patient_id,
        medicine_id: rx.medicine_id,
        dosage: rx.dosage,
        dose_times: rx.dose_times,
        instructions: rx.instructions,
        start_date: rx.start_date,
        end_date: rx.end_date,
      });
      createdPrescriptions.push(insertedRx);
    }

    const createdRequirements = [];
    for (const reqItem of care_requirements) {
      const insertedReq = await createCareRequirementInTx(client, {
        report_id: report.report_id,
        patient_id,
        type: reqItem.type,
        description: reqItem.description,
      });
      createdRequirements.push(insertedReq);
    }

    // Admission checkup transitions patient from awaiting_checkup -> active
    let updatedPatientStatus = patRes.rows[0].status;
    if (report_type === 'admission' && patRes.rows[0].status === 'awaiting_checkup') {
      await client.query(`UPDATE patient SET status = 'active' WHERE patient_id = $1`, [patient_id]);
      updatedPatientStatus = 'active';
    }

    return {
      ...report,
      patient_status: updatedPatientStatus,
      prescriptions: createdPrescriptions,
      care_requirements: createdRequirements,
    };
  });

  // Requirement 6: when a weekly or night report is created, notify guardian with slot 'report'
  let notificationResult = null;
  if (report_type === 'weekly' || report_type === 'night') {
    try {
      notificationResult = await notificationService.sendReportNotification(created.report_id);
    } catch (err) {
      console.error('Failed to send report notification:', err.message);
    }
  }

  return {
    ...created,
    notification: notificationResult,
  };
}

module.exports = {
  listReports,
  getReportById,
  createReport,
};
