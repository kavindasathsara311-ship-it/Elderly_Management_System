const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const notificationService = require('../services/notification.service');

const list = asyncHandler(async (req, res) => {
  const notifications = await notificationService.listNotifications({
    slot: req.query.slot,
    send_status: req.query.send_status,
    patient_id: req.query.patient_id,
    date: req.query.date,
  });
  return sendSuccess(res, { message: 'Notifications retrieved', data: notifications });
});

const triggerSlot = asyncHandler(async (req, res) => {
  const summary = await notificationService.runSlotNotifications(req.body.slot);
  return sendSuccess(res, {
    message: `Notification batch for slot ${req.body.slot} completed`,
    data: summary,
  });
});

module.exports = {
  list,
  triggerSlot,
};
