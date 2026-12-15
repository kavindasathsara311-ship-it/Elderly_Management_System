const TIMEZONE = 'Asia/Colombo';

// SQL fragments for consistent Asia/Colombo date and time comparisons
const COLOMBO_NOW_SQL = `(NOW() AT TIME ZONE '${TIMEZONE}')`;
const COLOMBO_TODAY_SQL = `(NOW() AT TIME ZONE '${TIMEZONE}')::date`;
const COLOMBO_TIME_SQL = `(NOW() AT TIME ZONE '${TIMEZONE}')::time`;

/**
 * Returns today's date in Asia/Colombo formatted as YYYY-MM-DD.
 */
function getColomboToday(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Returns current time in Asia/Colombo formatted as HH:MM:SS.
 */
function getColomboTime(date = new Date()) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

module.exports = {
  TIMEZONE,
  COLOMBO_NOW_SQL,
  COLOMBO_TODAY_SQL,
  COLOMBO_TIME_SQL,
  getColomboToday,
  getColomboTime,
};
