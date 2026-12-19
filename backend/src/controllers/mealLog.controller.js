const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const mealLogService = require('../services/mealLog.service');

const list = asyncHandler(async (req, res) => {
  const logs = await mealLogService.listMealLogs(
    {
      allocation_id: req.query.allocation_id,
      patient_id: req.query.patient_id,
      date: req.query.date,
    },
    req.user
  );
  return sendSuccess(res, { message: 'Meal logs retrieved', data: logs });
});

const create = asyncHandler(async (req, res) => {
  // nurse_id comes strictly from JWT (req.user.nurse_id)
  const log = await mealLogService.logMeal(req.user.nurse_id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Meal logged successfully', data: log });
});

module.exports = {
  list,
  create,
};
