const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const patientController = require('../controllers/patient.controller');

const router = express.Router();

router.use(authenticate);

const PATIENT_STATUSES = ['awaiting_checkup', 'active', 'discharged', 'deceased'];
const GENDERS = ['male', 'female', 'other'];

router.get(
  '/',
  authorizeRoles('admin', 'doctor'),
  [
    query('status').optional({ values: 'falsy' }).isIn(PATIENT_STATUSES).withMessage('Invalid patient status filter'),
  ],
  validate,
  patientController.list
);

router.get(
  '/:id',
  authorizeRoles('admin', 'doctor'),
  [param('id').isInt({ min: 1 }).withMessage('Valid patient id is required')],
  validate,
  patientController.getById
);

router.post(
  '/',
  authorizeRoles('admin'),
  [
    body('name').trim().notEmpty().withMessage('Patient name is required').isLength({ max: 100 }),
    body('date_of_birth').isISO8601().withMessage('Valid date_of_birth (YYYY-MM-DD) is required'),
    body('gender').optional({ values: 'falsy' }).isIn(GENDERS).withMessage('Gender must be male, female, or other'),
    body('nic_no').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
    body('room_no').optional({ values: 'falsy' }).trim().isLength({ max: 10 }),
    body('admission_date').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid admission_date'),
    body('guardian_id').optional().isInt({ min: 1 }).withMessage('Valid guardian_id is required'),
    body('guardian').optional().isObject().withMessage('guardian must be an object'),
    body('guardian.name')
      .if(body('guardian_id').not().exists())
      .trim()
      .notEmpty()
      .withMessage('Guardian name is required when creating a new guardian')
      .isLength({ max: 100 }),
    body('guardian.phone')
      .if(body('guardian_id').not().exists())
      .trim()
      .notEmpty()
      .withMessage('Guardian phone is required when creating a new guardian')
      .isLength({ max: 20 }),
    body('guardian.email')
      .optional({ values: 'falsy' })
      .isEmail()
      .withMessage('Valid guardian email is required')
      .isLength({ max: 100 }),
    body('guardian.relationship').optional({ values: 'falsy' }).trim().isLength({ max: 50 }),
    body('guardian.address').optional({ values: 'falsy' }).trim(),
  ],
  validate,
  patientController.admit
);

router.put(
  '/:id',
  authorizeRoles('admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid patient id is required'),
    body('guardian_id').optional().isInt({ min: 1 }).withMessage('Valid guardian_id is required'),
    body('name').optional().trim().notEmpty().withMessage('Patient name cannot be empty').isLength({ max: 100 }),
    body('date_of_birth').optional().isISO8601().withMessage('Valid date_of_birth is required'),
    body('gender').optional({ values: 'falsy' }).isIn(GENDERS).withMessage('Gender must be male, female, or other'),
    body('nic_no').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
    body('room_no').optional({ values: 'falsy' }).trim().isLength({ max: 10 }),
    body('status').optional().isIn(PATIENT_STATUSES).withMessage('Invalid patient status'),
  ],
  validate,
  patientController.update
);

module.exports = router;
