const db = require('../config/db');
const { COLOMBO_NOW_SQL, COLOMBO_TODAY_SQL } = require('../utils/date');
const { verifyNurseAllocationToday } = require('./nurseAccess.helper');

async function listMealLogs({ allocation_id, patient_id, date }, currentUser) {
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

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT ml.meal_log_id,
            ml.allocation_id,
            a.patient_id,
            a.nurse_id,
            a.alloc_date,
            p.name AS patient_name,
            p.room_no,
            n.name AS nurse_name,
            ml.meal_type,
            ml.food_given,
            ml.amount_eaten,
            ml.notes,
            ml.logged_at
     FROM meal_log ml
     JOIN allocation a ON a.allocation_id = ml.allocation_id
     JOIN patient p ON p.patient_id = a.patient_id
     JOIN nurse n ON n.nurse_id = a.nurse_id
     ${whereClause}
     ORDER BY a.alloc_date DESC, ml.logged_at DESC`,
    params
  );

  return rows;
}

async function logMeal(nurseId, { allocation_id, patient_id, meal_type, food_given, amount_eaten, notes }) {
  const alloc = await verifyNurseAllocationToday({
    nurseId,
    allocationId: allocation_id ? Number(allocation_id) : null,
    patientId: patient_id ? Number(patient_id) : null,
  });

  const { rows } = await db.query(
    `INSERT INTO meal_log (allocation_id, meal_type, food_given, amount_eaten, notes, logged_at)
     VALUES ($1, $2, $3, $4, $5, ${COLOMBO_NOW_SQL})
     ON CONFLICT (allocation_id, meal_type)
     DO UPDATE SET
       food_given = EXCLUDED.food_given,
       amount_eaten = EXCLUDED.amount_eaten,
       notes = EXCLUDED.notes,
       logged_at = ${COLOMBO_NOW_SQL}
     RETURNING *`,
    [
      alloc.allocation_id,
      meal_type,
      food_given ? food_given.trim() : null,
      amount_eaten,
      notes ? notes.trim() : null,
    ]
  );

  return rows[0];
}

module.exports = {
  listMealLogs,
  logMeal,
};
