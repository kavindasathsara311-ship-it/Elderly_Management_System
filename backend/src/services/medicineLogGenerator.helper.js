const { COLOMBO_TODAY_SQL } = require('../utils/date');

/**
 * Generates pending medicine_log rows for a specific allocation from all active
 * prescriptions that cover the allocation date.
 */
async function generateLogsForAllocation(client, allocationId, patientId, allocDate = null) {
  const dateExpr = allocDate ? '$3::date' : COLOMBO_TODAY_SQL;
  const params = allocDate ? [allocationId, patientId, allocDate] : [allocationId, patientId];

  const { rows } = await client.query(
    `INSERT INTO medicine_log (allocation_id, prescription_id, scheduled_time, status)
     SELECT $1,
            pr.prescription_id,
            t.scheduled_time,
            'pending'
     FROM prescription pr
     CROSS JOIN LATERAL unnest(pr.dose_times) AS t(scheduled_time)
     WHERE pr.patient_id = $2
       AND pr.status = 'active'
       AND pr.start_date <= ${dateExpr}
       AND (pr.end_date IS NULL OR pr.end_date >= ${dateExpr})
     ON CONFLICT (allocation_id, prescription_id, scheduled_time) DO NOTHING
     RETURNING med_log_id, allocation_id, prescription_id, scheduled_time, status`,
    params
  );

  return rows;
}

/**
 * If an allocation exists today for the patient, generates pending medicine_log rows
 * for a newly added active prescription.
 */
async function generateTodayLogsForPrescription(client, prescriptionId, patientId) {
  const { rows } = await client.query(
    `INSERT INTO medicine_log (allocation_id, prescription_id, scheduled_time, status)
     SELECT a.allocation_id,
            pr.prescription_id,
            t.scheduled_time,
            'pending'
     FROM allocation a
     JOIN prescription pr ON pr.prescription_id = $1 AND pr.patient_id = a.patient_id
     CROSS JOIN LATERAL unnest(pr.dose_times) AS t(scheduled_time)
     WHERE a.patient_id = $2
       AND a.alloc_date = ${COLOMBO_TODAY_SQL}
       AND pr.status = 'active'
       AND pr.start_date <= ${COLOMBO_TODAY_SQL}
       AND (pr.end_date IS NULL OR pr.end_date >= ${COLOMBO_TODAY_SQL})
     ON CONFLICT (allocation_id, prescription_id, scheduled_time) DO NOTHING
     RETURNING med_log_id`,
    [prescriptionId, patientId]
  );

  return rows;
}

module.exports = {
  generateLogsForAllocation,
  generateTodayLogsForPrescription,
};
