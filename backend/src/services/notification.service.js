const db = require('../config/db');
const { COLOMBO_NOW_SQL, COLOMBO_TODAY_SQL, getColomboToday } = require('../utils/date');
const { sendNotificationMessage } = require('./notificationSender.service');
const { markOverdueAsMissed } = require('./medicineLog.service');

/**
 * Lists notification history for admin view, with optional filters.
 */
async function listNotifications({ slot, send_status, patient_id, date } = {}) {
  const conditions = [];
  const params = [];
  let idx = 1;

  if (slot) {
    conditions.push(`n.slot = $${idx++}`);
    params.push(slot);
  }
  if (send_status) {
    conditions.push(`n.send_status = $${idx++}`);
    params.push(send_status);
  }
  if (patient_id) {
    conditions.push(`n.patient_id = $${idx++}`);
    params.push(Number(patient_id));
  }
  if (date) {
    conditions.push(`n.created_at::date = $${idx++}::date`);
    params.push(date);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await db.query(
    `SELECT n.notification_id,
            n.patient_id,
            n.guardian_id,
            n.slot,
            n.message,
            n.channel,
            n.send_status,
            n.sent_at,
            n.created_at,
            p.name AS patient_name,
            p.room_no,
            g.name AS guardian_name,
            g.email AS guardian_email,
            g.phone AS guardian_phone
     FROM notification n
     JOIN patient p ON p.patient_id = n.patient_id
     JOIN guardian g ON g.guardian_id = n.guardian_id
     ${whereClause}
     ORDER BY n.created_at DESC, n.notification_id DESC`,
    params
  );

  return rows;
}

/**
 * Checks whether a notification for (patient_id, slot) was already sent today (Asia/Colombo).
 */
async function wasSentToday(patientId, slot) {
  const { rows } = await db.query(
    `SELECT notification_id
     FROM notification
     WHERE patient_id = $1
       AND slot = $2
       AND send_status = 'sent'
       AND created_at::date = ${COLOMBO_TODAY_SQL}
     LIMIT 1`,
    [patientId, slot]
  );
  return rows.length > 0;
}

/**
 * Inserts a notification row as pending, dispatches via channel sender, and updates send_status.
 * Skips sending if a 'sent' notification for the same patient and slot already exists today.
 */
async function sendAndRecordNotification({
  patientId,
  guardianId,
  slot,
  subject,
  message,
  channel = 'email',
  toEmail,
  toPhone,
}) {
  const alreadySent = await wasSentToday(patientId, slot);
  if (alreadySent) {
    return {
      skipped: true,
      reason: `Notification already sent today for patient ${patientId} and slot ${slot}`,
    };
  }

  const insertRes = await db.query(
    `INSERT INTO notification (patient_id, guardian_id, slot, message, channel, send_status, created_at)
     VALUES ($1, $2, $3, $4, $5, 'pending', ${COLOMBO_NOW_SQL})
     RETURNING notification_id`,
    [patientId, guardianId, slot, message, channel]
  );

  const notificationId = insertRes.rows[0].notification_id;
  const result = await sendNotificationMessage({
    channel,
    toEmail,
    toPhone,
    subject,
    text: message,
  });

  if (result.ok) {
    const updated = await db.query(
      `UPDATE notification
       SET send_status = 'sent',
           sent_at = ${COLOMBO_NOW_SQL}
       WHERE notification_id = $1
       RETURNING *`,
      [notificationId]
    );
    return { skipped: false, notification: updated.rows[0] };
  }

  const updated = await db.query(
    `UPDATE notification
     SET send_status = 'failed'
     WHERE notification_id = $1
     RETURNING *`,
    [notificationId]
  );
  return { skipped: false, error: result.error, notification: updated.rows[0] };
}

/**
 * Sends a guardian update when a weekly or night medical report is created (slot = 'report').
 */
async function sendReportNotification(reportId) {
  const { rows } = await db.query(
    `SELECT mr.report_id,
            mr.report_type,
            mr.report_date,
            mr.diagnosis,
            mr.notes,
            p.patient_id,
            p.name AS patient_name,
            p.room_no,
            g.guardian_id,
            g.name AS guardian_name,
            g.email AS guardian_email,
            g.phone AS guardian_phone,
            d.name AS doctor_name
     FROM medical_report mr
     JOIN patient p ON p.patient_id = mr.patient_id
     JOIN guardian g ON g.guardian_id = p.guardian_id
     JOIN doctor d ON d.doctor_id = mr.doctor_id
     WHERE mr.report_id = $1`,
    [reportId]
  );

  if (rows.length === 0) {
    return null;
  }

  const r = rows[0];
  const typeLabel = r.report_type === 'weekly' ? 'Weekly Checkup' : 'Night Checkup';
  const lines = [
    `Dear ${r.guardian_name},`,
    '',
    `A ${typeLabel} medical report has been recorded for ${r.patient_name} (Room ${r.room_no || 'N/A'}) by ${r.doctor_name} on ${String(r.report_date).slice(0, 10)}.`,
  ];

  if (r.diagnosis) {
    lines.push(`Diagnosis / Summary: ${r.diagnosis}`);
  }
  if (r.notes) {
    lines.push(`Doctor Notes: ${r.notes}`);
  }
  lines.push('', 'Warm regards,', 'CareConnect Care Home');

  return sendAndRecordNotification({
    patientId: r.patient_id,
    guardianId: r.guardian_id,
    slot: 'report',
    subject: `CareConnect ${typeLabel} Report - ${r.patient_name}`,
    message: lines.join('\n'),
    channel: 'email',
    toEmail: r.guardian_email,
    toPhone: r.guardian_phone,
  });
}

function buildDailySummaryMessage({ patient, slot, today, meals, medLogs }) {
  const slotLabels = {
    '08:00': 'Morning (08:00)',
    '11:00': 'Midday (11:00)',
    '20:00': 'Evening (20:00)',
  };

  const lines = [
    `Dear ${patient.guardian_name},`,
    '',
    `Here is the ${slotLabels[slot] || slot} daily care update for ${patient.patient_name} (Room ${patient.room_no || 'N/A'}) on ${today}:`,
    '',
    'Meals Today:',
  ];

  if (meals.length === 0) {
    lines.push('- No meals logged yet today.');
  } else {
    for (const meal of meals) {
      lines.push(
        `- ${meal.meal_type.toUpperCase()}: ${meal.food_given || 'Meal provided'} (Amount eaten: ${meal.amount_eaten})${meal.notes ? ` - ${meal.notes}` : ''}`
      );
    }
  }

  const given = medLogs.filter((m) => m.status === 'given');
  const pending = medLogs.filter((m) => m.status === 'pending');
  const missed = medLogs.filter((m) => m.status === 'missed');
  const refused = medLogs.filter((m) => m.status === 'refused');

  lines.push(
    '',
    `Medicines Today (Given: ${given.length}, Pending: ${pending.length}, Missed: ${missed.length}, Refused: ${refused.length}):`
  );

  if (medLogs.length === 0) {
    lines.push('- No medicines scheduled today.');
  } else {
    for (const med of medLogs) {
      const timeStr = String(med.scheduled_time).slice(0, 5);
      const reasonPart = med.reason ? ` (${med.reason})` : '';
      lines.push(`- ${timeStr} | ${med.medicine_name} ${med.dosage}: ${med.status.toUpperCase()}${reasonPart}`);
    }
  }

  lines.push('', 'Warm regards,', 'CareConnect Care Home');
  return lines.join('\n');
}

/**
 * Runs a scheduled daily update batch ('08:00', '11:00', or '20:00').
 * Marks overdue medicines missed before 11:00 and 20:00 notifications.
 */
async function runSlotNotifications(slot) {
  let overdueMarked = [];
  if (slot === '11:00' || slot === '20:00') {
    overdueMarked = await markOverdueAsMissed();
  }

  const today = getColomboToday();
  const { rows: patients } = await db.query(
    `SELECT p.patient_id,
            p.name AS patient_name,
            p.room_no,
            g.guardian_id,
            g.name AS guardian_name,
            g.email AS guardian_email,
            g.phone AS guardian_phone,
            a.allocation_id
     FROM patient p
     JOIN guardian g ON g.guardian_id = p.guardian_id
     LEFT JOIN allocation a ON a.patient_id = p.patient_id AND a.alloc_date = ${COLOMBO_TODAY_SQL}
     WHERE p.status = 'active'
     ORDER BY p.patient_id ASC`
  );

  const allocationIds = patients.map((p) => p.allocation_id).filter(Boolean);
  let meals = [];
  let medLogs = [];

  if (allocationIds.length > 0) {
    const [mealRes, medRes] = await Promise.all([
      db.query(
        `SELECT allocation_id, meal_type, food_given, amount_eaten, notes
         FROM meal_log
         WHERE allocation_id = ANY($1::int[])
         ORDER BY logged_at ASC`,
        [allocationIds]
      ),
      db.query(
        `SELECT ml.allocation_id, ml.scheduled_time, ml.status, ml.reason,
                pr.dosage, m.name AS medicine_name
         FROM medicine_log ml
         JOIN prescription pr ON pr.prescription_id = ml.prescription_id
         JOIN medicine m ON m.medicine_id = pr.medicine_id
         WHERE ml.allocation_id = ANY($1::int[])
         ORDER BY ml.scheduled_time ASC, ml.med_log_id ASC`,
        [allocationIds]
      ),
    ]);
    meals = mealRes.rows;
    medLogs = medRes.rows;
  }

  let sentCount = 0;
  let skippedCount = 0;
  let failedCount = 0;
  const results = [];

  for (const patient of patients) {
    const patientMeals = patient.allocation_id
      ? meals.filter((m) => m.allocation_id === patient.allocation_id)
      : [];
    const patientMeds = patient.allocation_id
      ? medLogs.filter((m) => m.allocation_id === patient.allocation_id)
      : [];

    const message = buildDailySummaryMessage({
      patient,
      slot,
      today,
      meals: patientMeals,
      medLogs: patientMeds,
    });

    const outcome = await sendAndRecordNotification({
      patientId: patient.patient_id,
      guardianId: patient.guardian_id,
      slot,
      subject: `CareConnect Daily Update (${slot}) - ${patient.patient_name}`,
      message,
      channel: 'email',
      toEmail: patient.guardian_email,
      toPhone: patient.guardian_phone,
    });

    if (outcome.skipped) {
      skippedCount += 1;
    } else if (outcome.notification?.send_status === 'sent') {
      sentCount += 1;
    } else {
      failedCount += 1;
    }

    results.push({
      patient_id: patient.patient_id,
      patient_name: patient.patient_name,
      skipped: outcome.skipped,
      send_status: outcome.notification?.send_status || 'skipped',
      error: outcome.error || outcome.reason || null,
    });
  }

  return {
    slot,
    date: today,
    overdue_marked_missed: overdueMarked.length,
    total_patients: patients.length,
    sent_count: sentCount,
    skipped_count: skippedCount,
    failed_count: failedCount,
    results,
  };
}

module.exports = {
  listNotifications,
  wasSentToday,
  sendAndRecordNotification,
  sendReportNotification,
  runSlotNotifications,
};
