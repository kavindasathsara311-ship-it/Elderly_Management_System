const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const guardianService = require('../services/guardian.service');

const list = asyncHandler(async (req, res) => {
  const guardians = await guardianService.listGuardians({ search: req.query.search });
  return sendSuccess(res, { message: 'Guardians retrieved', data: guardians });
});

const getById = asyncHandler(async (req, res) => {
  const guardian = await guardianService.getGuardianById(Number(req.params.id));
  return sendSuccess(res, { message: 'Guardian retrieved', data: guardian });
});

const create = asyncHandler(async (req, res) => {
  const guardian = await guardianService.createGuardian(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Guardian created', data: guardian });
});

const update = asyncHandler(async (req, res) => {
  const guardian = await guardianService.updateGuardian(Number(req.params.id), req.body);
  return sendSuccess(res, { message: 'Guardian updated', data: guardian });
});

module.exports = {
  list,
  getById,
  create,
  update,
};
