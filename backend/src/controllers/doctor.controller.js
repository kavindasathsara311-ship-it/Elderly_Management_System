const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const doctorService = require('../services/doctor.service');

const list = asyncHandler(async (req, res) => {
  const doctors = await doctorService.listDoctors({ is_active: req.query.is_active });
  return sendSuccess(res, { message: 'Doctors retrieved', data: doctors });
});

const getById = asyncHandler(async (req, res) => {
  const doctor = await doctorService.getDoctorById(Number(req.params.id));
  return sendSuccess(res, { message: 'Doctor retrieved', data: doctor });
});

const create = asyncHandler(async (req, res) => {
  const doctor = await doctorService.createDoctor(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Doctor created', data: doctor });
});

const update = asyncHandler(async (req, res) => {
  const doctor = await doctorService.updateDoctor(Number(req.params.id), req.body);
  return sendSuccess(res, { message: 'Doctor updated', data: doctor });
});

module.exports = {
  list,
  getById,
  create,
  update,
};
