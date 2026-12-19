const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const medicineLogService = require('../services/medicineLog.service');

const list = asyncHandler(async (req, res) => {
  const logs = await medicineLogService.listMedicineLogs(
    {
      allocation_id: req.query.allocation_id,
      patient_id: req.query.patient_id,
      date: req.query.date,
      status: req.query.status,
    },
    req.user
  );
  return sendSuccess(res, { message: 'Medicine logs retrieved', data: logs });
});

const updateStatus = asyncHandler(async (req, res) => {
  // nurse_id comes strictly from JWT (req.user.nurse_id)
  const log = await medicineLogService.updateMedicineLogStatus(
    Number(req.params.id),
    req.user.nurse_id,
    req.body
  );
  return sendSuccess(res, { message: 'Medicine log updated', data: log });
});

module.exports = {
  list,
  updateStatus,
};
