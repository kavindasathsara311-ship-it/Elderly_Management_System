const db = require('../config/db');
const AppError = require('../utils/AppError');
const { COLOMBO_TODAY_SQL, getColomboToday } = require('../utils/date');
const { generateLogsForAllocation } = require('./medicineLogGenerator.helper');

async function listAllocations({ date } = {}) {
  const targetDate = date || getColomboToday();

  const { rows } = await db.query(
    `SELECT a.allocation_id,
            a.patient_id,
            a.nurse_id,
            a.alloc_date,
            a.assigned_by,
            p.name AS patient_name,
            p.room_no,
            p.status AS patient_status,
            n.name AS nurse_name,
            n.shift AS nurse_shift,
            COUNT(DISTINCT ml.med_log_id)::int AS total_med_logs,
            COUNT(DISTINCT ml.med_log_id) FILTER (WHERE ml.status = 'pending')::int AS pending_med_logs,
            COUNT(DISTINCT ml.med_log_id) FILTER (WHERE ml.status = 'given')::int AS given_med_logs,
            COUNT(DISTINCT mll.meal_log_id)::int AS meal_logs_count
     FROM allocation a
     JOIN patient p ON p.patient_id = a.patient_id
     JOIN nurse n ON n.nurse_id = a.nurse_id
     LEFT JOIN medicine_log ml ON ml.allocation_id = a.allocation_id
     LEFT JOIN meal_log mll ON mll.allocation_id = a.allocation_id
     WHERE a.alloc_date = $1::date
     GROUP BY a.allocation_id, p.patient_id, n.nurse_id
     ORDER BY p.room_no NULLS LAST, p.name ASC`,
    [targetDate]
  );

  return rows;
}

async function getMyTodayAllocations(nurseId) {
  if (!nurseId) {
    throw new AppError('Only registered nurses can access today\'s allocations', 403);
  }

  const today = getColomboToday();
  const { rows: allocations } = await db.query(
    `SELECT a.allocation_id,
            a.patient_id,
            a.nurse_id,
            a.alloc_date,
            p.name AS patient_name,
            p.date_of_birth,
            p.gender,
            p.room_no,
            p.status AS patient_status,
            g.name AS guardian_name,
            g.phone AS guardian_phone
     FROM allocation a
     JOIN patient p ON p.patient_id = a.patient_id
     JOIN guardian g ON g.guardian_id = p.guardian_id
     WHERE a.nurse_id = $1
       AND a.alloc_date = ${COLOMBO_TODAY_SQL}
     ORDER BY p.room_no NULLS LAST, p.name ASC`,
    [nurseId]
  );

  if (allocations.length === 0) {
    return [];
  }

  const allocationIds = allocations.map((a) => a.allocation_id);
  const patientIds = allocations.map((a) => a.patient_id);

  const [reqRes, medLogRes, mealLogRes, rxRes] = await Promise.all([
    db.query(
      `SELECT requirement_id, patient_id, type, description
       FROM care_requirement
       WHERE patient_id = ANY($1::int[]) AND status = 'active'
       ORDER BY requirement_id ASC`,
      [patientIds]
    ),
    db.query(
      `SELECT ml.med_log_id,
              ml.allocation_id,
              ml.prescription_id,
              ml.scheduled_time,
              ml.status,
              ml.given_at,
              ml.reason,
              pr.dosage,
              pr.instructions,
              m.name AS medicine_name,
              m.unit AS medicine_unit
       FROM medicine_log ml
       JOIN prescription pr ON pr.prescription_id = ml.prescription_id
       JOIN medicine m ON m.medicine_id = pr.medicine_id
       WHERE ml.allocation_id = ANY($1::int[])
       ORDER BY ml.scheduled_time ASC, ml.med_log_id ASC`,
      [allocationIds]
    ),
    db.query(
      `SELECT meal_log_id, allocation_id, meal_type, food_given, amount_eaten, notes, logged_at
       FROM meal_log
       WHERE allocation_id = ANY($1::int[])
       ORDER BY logged_at ASC`,
      [allocationIds]
    ),
    db.query(
      `SELECT pr.prescription_id, pr.patient_id, pr.dosage, pr.dose_times, pr.instructions,
              m.name AS medicine_name, m.unit AS medicine_unit
       FROM prescription pr
       JOIN medicine m ON m.medicine_id = pr.medicine_id
       WHERE pr.patient_id = ANY($1::int[])
         AND pr.status = 'active'
         AND pr.start_date <= $2::date
         AND (pr.end_date IS NULL OR pr.end_date >= $2::date)
       ORDER BY pr.prescription_id ASC`,
      [patientIds, today]
    ),
  ]);

  return allocations.map((alloc) => ({
    ...alloc,
    care_requirements: reqRes.rows.filter((r) => r.patient_id === alloc.patient_id),
    active_prescriptions: rxRes.rows.filter((r) => r.patient_id === alloc.patient_id),
    medicine_logs: medLogRes.rows.filter((m) => m.allocation_id === alloc.allocation_id),
    meal_logs: mealLogRes.rows.filter((m) => m.allocation_id === alloc.allocation_id),
  }));
}

async function getAllocationById(allocationId, currentUser) {
  const { rows } = await db.query(
    `SELECT a.allocation_id,
            a.patient_id,
            a.nurse_id,
            a.alloc_date,
            a.assigned_by,
            p.name AS patient_name,
            p.date_of_birth,
            p.gender,
            p.room_no,
            p.status AS patient_status,
            g.name AS guardian_name,
            g.phone AS guardian_phone,
            n.name AS nurse_name,
            n.shift AS nurse_shift
     FROM allocation a
     JOIN patient p ON p.patient_id = a.patient_id
     JOIN guardian g ON g.guardian_id = p.guardian_id
     JOIN nurse n ON n.nurse_id = a.nurse_id
     WHERE a.allocation_id = $1`,
    [allocationId]
  );

  if (rows.length === 0) {
    throw new AppError('Allocation not found', 404);
  }

  const alloc = rows[0];
  const today = getColomboToday();

  if (currentUser.role === 'nurse') {
    if (!currentUser.nurse_id || alloc.nurse_id !== currentUser.nurse_id) {
      throw new AppError('You are not allocated to this patient', 403);
    }
    if (String(alloc.alloc_date).slice(0, 10) !== today) {
      throw new AppError('Nurses can only access today\'s allocated patients', 403);
    }
  }

  const [reqRes, rxRes, medLogRes, mealLogRes] = await Promise.all([
    db.query(
      `SELECT requirement_id, type, description, status, created_at
       FROM care_requirement
       WHERE patient_id = $1 AND status = 'active'
       ORDER BY requirement_id ASC`,
      [alloc.patient_id]
    ),
    db.query(
      `SELECT pr.prescription_id, pr.dosage, pr.dose_times, pr.instructions, pr.start_date, pr.end_date,
              m.name AS medicine_name, m.unit AS medicine_unit
       FROM prescription pr
       JOIN medicine m ON m.medicine_id = pr.medicine_id
       WHERE pr.patient_id = $1
         AND pr.status = 'active'
         AND pr.start_date <= $2::date
         AND (pr.end_date IS NULL OR pr.end_date >= $2::date)
       ORDER BY pr.prescription_id ASC`,
      [alloc.patient_id, String(alloc.alloc_date).slice(0, 10)]
    ),
    db.query(
      `SELECT ml.med_log_id, ml.allocation_id, ml.prescription_id, ml.scheduled_time,
              ml.status, ml.given_at, ml.reason,
              pr.dosage, pr.instructions, m.name AS medicine_name, m.unit AS medicine_unit
       FROM medicine_log ml
       JOIN prescription pr ON pr.prescription_id = ml.prescription_id
       JOIN medicine m ON m.medicine_id = pr.medicine_id
       WHERE ml.allocation_id = $1
       ORDER BY ml.scheduled_time ASC, ml.med_log_id ASC`,
      [allocationId]
    ),
    db.query(
      `SELECT meal_log_id, allocation_id, meal_type, food_given, amount_eaten, notes, logged_at
       FROM meal_log
       WHERE allocation_id = $1
       ORDER BY logged_at ASC`,
      [allocationId]
    ),
  ]);

  return {
    ...alloc,
    care_requirements: reqRes.rows,
    active_prescriptions: rxRes.rows,
    medicine_logs: medLogRes.rows,
    meal_logs: mealLogRes.rows,
  };
}

async function createAllocation({ patient_id, nurse_id, alloc_date, assigned_by }) {
  const targetDate = alloc_date || getColomboToday();

  return db.withTransaction(async (client) => {
    const patRes = await client.query('SELECT patient_id, name, status FROM patient WHERE patient_id = $1', [
      patient_id,
    ]);
    if (patRes.rows.length === 0) {
      throw new AppError('Patient not found', 404);
    }
    if (patRes.rows[0].status !== 'active') {
      throw new AppError(
        `Cannot allocate nurse: patient status is "${patRes.rows[0].status}". Patient must be active.`,
        400
      );
    }

    const nurseRes = await client.query(
      `SELECT n.nurse_id, n.name, u.is_active
       FROM nurse n
       JOIN app_user u ON u.user_id = n.user_id
       WHERE n.nurse_id = $1`,
      [nurse_id]
    );
    if (nurseRes.rows.length === 0) {
      throw new AppError('Nurse not found', 404);
    }
    if (!nurseRes.rows[0].is_active) {
      throw new AppError('Selected nurse account is inactive', 400);
    }

    const dupRes = await client.query(
      'SELECT allocation_id FROM allocation WHERE patient_id = $1 AND alloc_date = $2::date',
      [patient_id, targetDate]
    );
    if (dupRes.rows.length > 0) {
      throw new AppError(`Patient already has a nurse allocated for ${targetDate}`, 409);
    }

    const allocRes = await client.query(
      `INSERT INTO allocation (patient_id, nurse_id, alloc_date, assigned_by)
       VALUES ($1, $2, $3::date, $4)
       RETURNING allocation_id, patient_id, nurse_id, alloc_date, assigned_by`,
      [patient_id, nurse_id, targetDate, assigned_by]
    );

    const allocation = allocRes.rows[0];
    const generatedLogs = await generateLogsForAllocation(
      client,
      allocation.allocation_id,
      patient_id,
      targetDate
    );

    return {
      ...allocation,
      patient_name: patRes.rows[0].name,
      nurse_name: nurseRes.rows[0].name,
      generated_medicine_logs: generatedLogs,
    };
  });
}

async function reassignAllocation(allocationId, { nurse_id, assigned_by }) {
  return db.withTransaction(async (client) => {
    const existing = await client.query('SELECT * FROM allocation WHERE allocation_id = $1', [
      allocationId,
    ]);
    if (existing.rows.length === 0) {
      throw new AppError('Allocation not found', 404);
    }
    const current = existing.rows[0];

    const nurseRes = await client.query(
      `SELECT n.nurse_id, n.name, u.is_active
       FROM nurse n
       JOIN app_user u ON u.user_id = n.user_id
       WHERE n.nurse_id = $1`,
      [nurse_id]
    );
    if (nurseRes.rows.length === 0) {
      throw new AppError('Nurse not found', 404);
    }
    if (!nurseRes.rows[0].is_active) {
      throw new AppError('Selected nurse account is inactive', 400);
    }

    const { rows } = await client.query(
      `UPDATE allocation
       SET nurse_id = $1,
           assigned_by = $2
       WHERE allocation_id = $3
       RETURNING *`,
      [nurse_id, assigned_by, allocationId]
    );

    await generateLogsForAllocation(client, allocationId, current.patient_id, current.alloc_date);

    return {
      ...rows[0],
      nurse_name: nurseRes.rows[0].name,
    };
  });
}

module.exports = {
  listAllocations,
  getMyTodayAllocations,
  getAllocationById,
  createAllocation,
  reassignAllocation,
};
