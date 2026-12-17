const db = require('../config/db');
const AppError = require('../utils/AppError');

async function listMedicines({ search } = {}) {
  const params = [];
  let whereClause = '';
  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    whereClause = 'WHERE name ILIKE $1';
  }

  const { rows } = await db.query(
    `SELECT medicine_id, name, unit
     FROM medicine
     ${whereClause}
     ORDER BY name ASC`,
    params
  );
  return rows;
}

async function createMedicine({ name, unit }) {
  const existing = await db.query('SELECT medicine_id FROM medicine WHERE LOWER(name) = LOWER($1)', [
    name.trim(),
  ]);
  if (existing.rows.length > 0) {
    throw new AppError(`Medicine "${name.trim()}" already exists`, 409);
  }

  const { rows } = await db.query(
    `INSERT INTO medicine (name, unit)
     VALUES ($1, $2)
     RETURNING medicine_id, name, unit`,
    [name.trim(), unit ? unit.trim() : null]
  );
  return rows[0];
}

module.exports = {
  listMedicines,
  createMedicine,
};
