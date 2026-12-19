const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const medicineLogController = require('../controllers/medicineLog.controller');

const router = express.Router();

router.use(authenticate);

const LOG_STATUSES = ['pending', 'given', 'missed', 'refused'];

router.get(
  '/',
  authorizeRoles('admin', 'doctor', 'nurse'),
  [
    query('allocation_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('patient_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('date').optional({ values: 'falsy' }).isISO8601(),
    query('status').optional({ values: 'falsy' }).isIn(LOG_STATUSES),
  ],
  validate,
  medicineLogController.list
);

router.patch(
  '/:id',
  authorizeRoles('nurse'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid medicine log id is required'),
    body('status').isIn(['given', 'missed', 'refused']).withMessage('status must be given, missed, or refused'),
    body('reason')
      .if(body('status').isIn(['missed', 'refused']))
      .trim()
      .notEmpty()
      .withMessage('reason is required when status is missed or refused'),
    body('reason').optional({ values: 'falsy' }).trim(),
  ],
  validate,
  medicineLogController.updateStatus
);

module.exports = router;
