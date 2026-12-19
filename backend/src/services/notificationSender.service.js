const nodemailer = require('nodemailer');
const env = require('../config/env');

let transporter = null;

function isSmtpConfigured() {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.pass,
      },
    });
  }
  return transporter;
}

/**
 * Channel-abstracted notification sender.
 * Currently supports 'email' via Nodemailer; 'sms' can be plugged in here later.
 */
async function sendNotificationMessage({ channel = 'email', toEmail, toPhone, subject, text }) {
  if (channel === 'email') {
    if (!toEmail) {
      return { ok: false, error: 'Guardian has no email address' };
    }
    if (!isSmtpConfigured()) {
      return { ok: false, error: 'SMTP credentials are not configured in .env' };
    }

    try {
      const info = await getTransporter().sendMail({
        from: env.smtp.from,
        to: toEmail,
        subject,
        text,
      });
      return { ok: true, messageId: info.messageId };
    } catch (err) {
      return { ok: false, error: err.message };
    }
  }

  if (channel === 'sms') {
    if (!toPhone) {
      return { ok: false, error: 'Guardian has no phone number' };
    }
    return { ok: false, error: 'SMS provider not configured yet' };
  }

  return { ok: false, error: `Unsupported notification channel: ${channel}` };
}

module.exports = {
  sendNotificationMessage,
  isSmtpConfigured,
};
