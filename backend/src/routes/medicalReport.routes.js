const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const { validateDoseTimesArray } = require('../utils/validators');
const medicalReportController = require('../controllers/medicalReport.controller');

const router = express.Router();

router.use(authenticate);

const REPORT_TYPES = ['admission', 'weekly', 'night'];
const REQUIREMENT_TYPES = ['diet', 'allergy', 'mobility', 'special_care', 'other'];

router.get(
  '/',
  authorizeRoles('admin', 'doctor'),
  [
    query('patient_id').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Invalid patient_id'),
    query('report_type').optional({ values: 'falsy' }).isIn(REPORT_TYPES).withMessage('Invalid report_type'),
  ],
  validate,
  medicalReportController.list
);

router.get(
  '/:id',
  authorizeRoles('admin', 'doctor'),
  [param('id').isInt({ min: 1 }).withMessage('Valid report id is required')],
  validate,
  medicalReportController.getById
);

router.post(
  '/',
  authorizeRoles('doctor'),
  [
    body('patient_id').isInt({ min: 1 }).withMessage('Valid patient_id is required'),
    body('report_type').isIn(REPORT_TYPES).withMessage('report_type must be admission, weekly, or night'),
    body('report_date').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid report_date'),
    body('diagnosis').optional({ values: 'falsy' }).trim(),
    body('notes').optional({ values: 'falsy' }).trim(),
    body('prescriptions').optional().isArray().withMessage('prescriptions must be an array'),
    body('prescriptions.*.medicine_id').isInt({ min: 1 }).withMessage('Valid medicine_id is required'),
    body('prescriptions.*.dosage').trim().notEmpty().withMessage('Dosage is required').isLength({ max: 50 }),
    body('prescriptions.*.dose_times').custom(validateDoseTimesArray),
    body('prescriptions.*.instructions').optional({ values: 'falsy' }).trim(),
    body('prescriptions.*.start_date').optional({ values: 'falsy' }).isISO8601(),
    body('prescriptions.*.end_date').optional({ values: 'falsy' }).isISO8601(),
    body('care_requirements').optional().isArray().withMessage('care_requirements must be an array'),
    body('care_requirements.*.type')
      .isIn(REQUIREMENT_TYPES)
      .withMessage('Care requirement type must be diet, allergy, mobility, special_care, or other'),
    body('care_requirements.*.description')
      .trim()
      .notEmpty()
      .withMessage('Care requirement description is required'),
  ],
  validate,
  medicalReportController.create
);

module.exports = router;
