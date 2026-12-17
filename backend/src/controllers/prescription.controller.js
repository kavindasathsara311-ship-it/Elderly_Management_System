const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const prescriptionService = require('../services/prescription.service');

const list = asyncHandler(async (req, res) => {
  const items = await prescriptionService.listPrescriptions({
    patient_id: req.query.patient_id,
    status: req.query.status,
  });
  return sendSuccess(res, { message: 'Prescriptions retrieved', data: items });
});

const create = asyncHandler(async (req, res) => {
  const item = await prescriptionService.createPrescription(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Prescription created', data: item });
});

const stop = asyncHandler(async (req, res) => {
  const item = await prescriptionService.stopPrescription(Number(req.params.id));
  return sendSuccess(res, { message: 'Prescription stopped', data: item });
});

module.exports = {
  list,
  create,
  stop,
};
