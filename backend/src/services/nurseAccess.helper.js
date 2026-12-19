const db = require('../config/db');
const AppError = require('../utils/AppError');
const { getColomboToday } = require('../utils/date');

/**
 * Verifies that the authenticated nurse (from JWT) is allocated to the target patient/allocation today (Asia/Colombo).
 */
async function verifyNurseAllocationToday({ nurseId, allocationId, patientId }) {
  if (!nurseId) {
    throw new AppError('Only registered nurses can perform care logging', 403);
  }

  const today = getColomboToday();

  if (allocationId) {
    const { rows } = await db.query(
      `SELECT allocation_id, patient_id, nurse_id, alloc_date
       FROM allocation
       WHERE allocation_id = $1`,
      [allocationId]
    );
    if (rows.length === 0) {
      throw new AppError('Allocation not found', 404);
    }
    const alloc = rows[0];
    if (alloc.nurse_id !== nurseId) {
      throw new AppError('Forbidden: you are not allocated to this patient', 403);
    }
    if (String(alloc.alloc_date).slice(0, 10) !== today) {
      throw new AppError('Forbidden: nurses can only log care for today\'s allocation', 403);
    }
    return alloc;
  }

  if (patientId) {
    const { rows } = await db.query(
      `SELECT allocation_id, patient_id, nurse_id, alloc_date
       FROM allocation
       WHERE patient_id = $1 AND alloc_date = $2::date`,
      [patientId, today]
    );
    if (rows.length === 0) {
      throw new AppError('Forbidden: no allocation exists for this patient today', 403);
    }
    const alloc = rows[0];
    if (alloc.nurse_id !== nurseId) {
      throw new AppError('Forbidden: you are not allocated to this patient today', 403);
    }
    return alloc;
  }

  throw new AppError('Either allocation_id or patient_id is required', 400);
}

module.exports = {
  verifyNurseAllocationToday,
};
