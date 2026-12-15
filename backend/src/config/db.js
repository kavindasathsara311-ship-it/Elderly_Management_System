const { Pool, types } = require('pg');
const env = require('./env');

// Return PostgreSQL DATE columns (OID 1082) as 'YYYY-MM-DD' strings without UTC shift
types.setTypeParser(1082, (val) => val);

const pool = new Pool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.database,
  user: env.db.user,
  password: env.db.password,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

// Ensure every session operates in Asia/Colombo so CURRENT_DATE / NOW() match local rules
pool.on('connect', (client) => {
  client.query(`SET TIME ZONE '${env.timezone}'`).catch((err) => {
    console.error('Failed to set PostgreSQL session timezone:', err.message);
  });
});

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL idle client error:', err.message);
});

async function query(text, params = []) {
  return pool.query(text, params);
}

async function getClient() {
  const client = await pool.connect();
  await client.query(`SET TIME ZONE '${env.timezone}'`);
  return client;
}

async function withTransaction(callback) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function testConnection() {
  const res = await query(
    `SELECT current_database() AS database,
            (NOW() AT TIME ZONE 'Asia/Colombo')::timestamp AS colombo_now,
            (NOW() AT TIME ZONE 'Asia/Colombo')::date AS colombo_today`
  );
  return res.rows[0];
}

module.exports = {
  pool,
  query,
  getClient,
  withTransaction,
  testConnection,
};
