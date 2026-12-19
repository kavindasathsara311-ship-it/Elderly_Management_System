const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const allocationService = require('../services/allocation.service');

const list = asyncHandler(async (req, res) => {
  const allocations = await allocationService.listAllocations({ date: req.query.date });
  return sendSuccess(res, { message: 'Allocations retrieved', data: allocations });
});

const myToday = asyncHandler(async (req, res) => {
  // nurse_id comes strictly from JWT (req.user.nurse_id)
  const allocations = await allocationService.getMyTodayAllocations(req.user.nurse_id);
  return sendSuccess(res, { message: 'Today\'s allocated patients retrieved', data: allocations });
});

const getById = asyncHandler(async (req, res) => {
  const allocation = await allocationService.getAllocationById(Number(req.params.id), req.user);
  return sendSuccess(res, { message: 'Allocation retrieved', data: allocation });
});

const create = asyncHandler(async (req, res) => {
  const allocation = await allocationService.createAllocation({
    patient_id: Number(req.body.patient_id),
    nurse_id: Number(req.body.nurse_id),
    alloc_date: req.body.alloc_date,
    assigned_by: req.user.user_id,
  });
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Nurse allocated and medicine logs generated',
    data: allocation,
  });
});

const reassign = asyncHandler(async (req, res) => {
  const allocation = await allocationService.reassignAllocation(Number(req.params.id), {
    nurse_id: Number(req.body.nurse_id),
    assigned_by: req.user.user_id,
  });
  return sendSuccess(res, { message: 'Allocation updated', data: allocation });
});

module.exports = {
  list,
  myToday,
  getById,
  create,
  reassign,
};
