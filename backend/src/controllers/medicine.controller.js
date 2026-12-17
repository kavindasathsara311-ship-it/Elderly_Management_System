const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const medicineService = require('../services/medicine.service');

const list = asyncHandler(async (req, res) => {
  const medicines = await medicineService.listMedicines({ search: req.query.search });
  return sendSuccess(res, { message: 'Medicines retrieved', data: medicines });
});

const create = asyncHandler(async (req, res) => {
  const medicine = await medicineService.createMedicine(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Medicine created', data: medicine });
});

module.exports = {
  list,
  create,
};
