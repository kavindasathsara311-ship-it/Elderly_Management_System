const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');

const envPath = path.resolve(__dirname, '../../.env');
if (!fs.existsSync(envPath)) {
  console.warn(
    `Warning: ${envPath} not found. Copy backend/.env.example to backend/.env and configure DB_PASSWORD.`
  );
}
dotenv.config({ path: envPath, override: true });

if (!process.env.DB_PASSWORD) {
  console.warn(
    'Warning: DB_PASSWORD is empty. Make sure backend/.env is saved with your PostgreSQL password.'
  );
}

const TIMEZONE = 'Asia/Colombo';
process.env.TZ = process.env.TZ || TIMEZONE;

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  timezone: TIMEZONE,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME || 'elderly_care',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'dev_insecure_fallback_secret_change_me',
    expiresIn: process.env.JWT_EXPIRES_IN || '12h',
  },
  smtp: {
    host: process.env.SMTP_HOST || 'sandbox.smtp.mailtrap.io',
    port: Number(process.env.SMTP_PORT) || 2525,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || '"CareConnect" <noreply@careconnect.local>',
  },
};

module.exports = env;
