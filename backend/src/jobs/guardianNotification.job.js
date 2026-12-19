const cron = require('node-cron');
const { TIMEZONE } = require('../utils/date');
const { markOverdueAsMissed } = require('../services/medicineLog.service');
const { runSlotNotifications } = require('../services/notification.service');

const scheduledTasks = [];

function startGuardianNotificationJobs() {
  if (scheduledTasks.length > 0) {
    return scheduledTasks;
  }

  const cronOptions = { timezone: TIMEZONE };

  // Mark pending medicine_log rows > 2h past scheduled_time as missed before 11:00 and 20:00 updates
  scheduledTasks.push(
    cron.schedule(
      '55 10,19 * * *',
      async () => {
        try {
          const updated = await markOverdueAsMissed();
          console.log(`[Cron Asia/Colombo] Marked ${updated.length} overdue medicine_log rows as missed.`);
        } catch (err) {
          console.error('[Cron] Overdue medicine check failed:', err.message);
        }
      },
      cronOptions
    )
  );

  // 08:00, 11:00, and 20:00 Asia/Colombo daily guardian notifications
  const slots = [
    { expr: '0 8 * * *', slot: '08:00' },
    { expr: '0 11 * * *', slot: '11:00' },
    { expr: '0 20 * * *', slot: '20:00' },
  ];

  for (const { expr, slot } of slots) {
    scheduledTasks.push(
      cron.schedule(
        expr,
        async () => {
          try {
            const summary = await runSlotNotifications(slot);
            console.log(
              `[Cron Asia/Colombo ${slot}] sent=${summary.sent_count}, skipped=${summary.skipped_count}, failed=${summary.failed_count}, overdueMarked=${summary.overdue_marked_missed}`
            );
          } catch (err) {
            console.error(`[Cron ${slot}] Guardian notification batch failed:`, err.message);
          }
        },
        cronOptions
      )
    );
  }

  console.log(`Scheduled guardian notification cron jobs in timezone ${TIMEZONE} (08:00, 11:00, 20:00 + overdue check).`);
  return scheduledTasks;
}

module.exports = {
  startGuardianNotificationJobs,
};
