const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateDoseTimesArray } = require('../utils/validators');
const prescriptionController = require('../controllers/prescription.controller');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorizeRoles('admin', 'doctor'),
  [
    query('patient_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('status').optional({ values: 'falsy' }).isIn(['active', 'stopped']),
  ],
  validate,
  prescriptionController.list
);

router.post(
  '/',
  authorizeRoles('doctor'),
  [
    body('report_id').isInt({ min: 1 }).withMessage('Valid report_id is required'),
    body('patient_id').optional().isInt({ min: 1 }),
    body('medicine_id').isInt({ min: 1 }).withMessage('Valid medicine_id is required'),
    body('dosage').trim().notEmpty().withMessage('Dosage is required').isLength({ max: 50 }),
    body('dose_times').custom(validateDoseTimesArray),
    body('instructions').optional({ values: 'falsy' }).trim(),
    body('start_date').optional({ values: 'falsy' }).isISO8601(),
    body('end_date').optional({ values: 'falsy' }).isISO8601(),
  ],
  validate,
  prescriptionController.create
);

router.patch(
  '/:id/stop',
  authorizeRoles('doctor'),
  [param('id').isInt({ min: 1 }).withMessage('Valid prescription id is required')],
  validate,
  prescriptionController.stop
);

module.exports = router;
