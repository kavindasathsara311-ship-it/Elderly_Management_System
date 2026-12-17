const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const careRequirementController = require('../controllers/careRequirement.controller');

const router = express.Router();

router.use(authenticate);

const REQUIREMENT_TYPES = ['diet', 'allergy', 'mobility', 'special_care', 'other'];

router.get(
  '/',
  authorizeRoles('admin', 'doctor'),
  [
    query('patient_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('status').optional({ values: 'falsy' }).isIn(['active', 'stopped']),
    query('type').optional({ values: 'falsy' }).isIn(REQUIREMENT_TYPES),
  ],
  validate,
  careRequirementController.list
);

router.post(
  '/',
  authorizeRoles('doctor'),
  [
    body('report_id').isInt({ min: 1 }).withMessage('Valid report_id is required'),
    body('patient_id').optional().isInt({ min: 1 }),
    body('type').isIn(REQUIREMENT_TYPES).withMessage('Invalid care requirement type'),
    body('description').trim().notEmpty().withMessage('Description is required'),
  ],
  validate,
  careRequirementController.create
);

router.patch(
  '/:id/stop',
  authorizeRoles('doctor'),
  [param('id').isInt({ min: 1 }).withMessage('Valid requirement id is required')],
  validate,
  careRequirementController.stop
);

module.exports = router;
