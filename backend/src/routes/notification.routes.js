const express = require('express');
const { body, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const notificationController = require('../controllers/notification.controller');

const router = express.Router();

router.use(authenticate);

const ALL_SLOTS = ['08:00', '11:00', '20:00', 'report'];
const DAILY_SLOTS = ['08:00', '11:00', '20:00'];
const SEND_STATUSES = ['pending', 'sent', 'failed'];

router.get(
  '/',
  authorizeRoles('admin'),
  [
    query('slot').optional({ values: 'falsy' }).isIn(ALL_SLOTS),
    query('send_status').optional({ values: 'falsy' }).isIn(SEND_STATUSES),
    query('patient_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('date').optional({ values: 'falsy' }).isISO8601(),
  ],
  validate,
  notificationController.list
);

router.post(
  '/trigger',
  authorizeRoles('admin'),
  [body('slot').isIn(DAILY_SLOTS).withMessage('slot must be 08:00, 11:00, or 20:00')],
  validate,
  notificationController.triggerSlot
);

module.exports = router;
