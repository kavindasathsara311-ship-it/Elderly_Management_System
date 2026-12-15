const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

function validateDoseTimesArray(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error('dose_times must be a non-empty array of times (e.g. ["08:00", "20:00"])');
  }
  for (const t of value) {
    if (typeof t !== 'string' || !TIME_PATTERN.test(t.trim())) {
      throw new Error(`Invalid time "${t}" in dose_times. Use HH:MM (24-hour) format.`);
    }
  }
  return true;
}

module.exports = {
  TIME_PATTERN,
  validateDoseTimesArray,
};
