const env = require('./config/env');
const db = require('./config/db');
const app = require('./app');
const { startGuardianNotificationJobs } = require('./jobs/guardianNotification.job');

async function startServer() {
  try {
    const info = await db.testConnection();
    console.log(
      `Connected to PostgreSQL database "${info.database}" (Asia/Colombo today: ${info.colombo_today})`
    );
  } catch (err) {
    console.error('Database connection warning on startup:', err.message);
  }

  if (env.nodeEnv !== 'test') {
    startGuardianNotificationJobs();
  }

  app.listen(env.port, () => {
    console.log(`CareConnect backend running on http://localhost:${env.port} (${env.nodeEnv})`);
  });
}

startServer();
