const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const careRequirementService = require('../services/careRequirement.service');

const list = asyncHandler(async (req, res) => {
  const items = await careRequirementService.listCareRequirements({
    patient_id: req.query.patient_id,
    status: req.query.status,
    type: req.query.type,
  });
  return sendSuccess(res, { message: 'Care requirements retrieved', data: items });
});

const create = asyncHandler(async (req, res) => {
  const item = await careRequirementService.createCareRequirement(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Care requirement created', data: item });
});

const stop = asyncHandler(async (req, res) => {
  const item = await careRequirementService.stopCareRequirement(Number(req.params.id));
  return sendSuccess(res, { message: 'Care requirement stopped', data: item });
});

module.exports = {
  list,
  create,
  stop,
};
