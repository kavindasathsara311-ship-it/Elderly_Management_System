const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const medicalReportService = require('../services/medicalReport.service');

const list = asyncHandler(async (req, res) => {
  const reports = await medicalReportService.listReports({
    patient_id: req.query.patient_id,
    report_type: req.query.report_type,
  });
  return sendSuccess(res, { message: 'Medical reports retrieved', data: reports });
});

const getById = asyncHandler(async (req, res) => {
  const report = await medicalReportService.getReportById(Number(req.params.id));
  return sendSuccess(res, { message: 'Medical report retrieved', data: report });
});

const create = asyncHandler(async (req, res) => {
  // doctor_id is taken exclusively from JWT (req.user.doctor_id)
  const report = await medicalReportService.createReport(req.user.doctor_id, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Medical report created', data: report });
});

module.exports = {
  list,
  getById,
  create,
};
