const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const patientService = require('../services/patient.service');

const list = asyncHandler(async (req, res) => {
  const patients = await patientService.listPatients({
    search: req.query.search,
    status: req.query.status,
  });
  return sendSuccess(res, { message: 'Patients retrieved', data: patients });
});

const getById = asyncHandler(async (req, res) => {
  const patient = await patientService.getPatientById(Number(req.params.id));
  return sendSuccess(res, { message: 'Patient retrieved', data: patient });
});

const admit = asyncHandler(async (req, res) => {
  const patient = await patientService.admitPatient(req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Patient admitted', data: patient });
});

const update = asyncHandler(async (req, res) => {
  const patient = await patientService.updatePatient(Number(req.params.id), req.body);
  return sendSuccess(res, { message: 'Patient updated', data: patient });
});

module.exports = {
  list,
  getById,
  admit,
  update,
};
