const bcrypt = require('bcrypt');
const db = require('../src/config/db');

const ADMIN_USERNAME = process.env.SEED_ADMIN_USERNAME || 'admin1';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@123';
const SALT_ROUNDS = 10;

async function seedAdmin() {
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, SALT_ROUNDS);

  const { rows } = await db.query(
    `INSERT INTO app_user (username, password_hash, role, is_active)
     VALUES ($1, $2, 'admin', TRUE)
     ON CONFLICT (username)
     DO UPDATE SET
       password_hash = EXCLUDED.password_hash,
       role = 'admin',
       is_active = TRUE
     RETURNING user_id, username, role, is_active, created_at`,
    [ADMIN_USERNAME, passwordHash]
  );

  const admin = rows[0];
  console.log('Seeded admin account successfully:');
  console.log({
    user_id: admin.user_id,
    username: admin.username,
    role: admin.role,
    is_active: admin.is_active,
    password: ADMIN_PASSWORD,
  });
}

seedAdmin()
  .catch((err) => {
    console.error('Seed failed:', err.message || err.code || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.pool.end();
  });
