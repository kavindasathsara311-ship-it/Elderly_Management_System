const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const nurseService = require('../services/nurse.service');

const list = asyncHandler(async (req, res) => {
  const nurses = await nurseService.listNurses({
    shift: req.query.shift,
    is_available: req.query.is_available,
    is_active: req.query.is_active,
  });
  return sendSuccess(res, { message: 'Nurses retrieved', data: nurses });
});

const getById = asyncHandler(async (req, res) => {
  const nurse = await nurseService.getNurseById(Number(req.params.id));
  return sendSuccess(res, { message: 'Nurse retrieved', data: nurse });
});

const create = asyncHandler(async (req, res) => {
  const nurse = await nurseService.createNurse(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Nurse created', data: nurse });
});

const update = asyncHandler(async (req, res) => {
  const nurse = await nurseService.updateNurse(Number(req.params.id), req.body);
  return sendSuccess(res, { message: 'Nurse updated', data: nurse });
});

module.exports = {
  list,
  getById,
  create,
  update,
};
