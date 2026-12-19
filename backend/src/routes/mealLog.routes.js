const express = require('express');
const { body, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const mealLogController = require('../controllers/mealLog.controller');

const router = express.Router();

router.use(authenticate);

const MEAL_TYPES = ['breakfast', 'lunch', 'dinner', 'snack'];
const AMOUNTS = ['none', 'quarter', 'half', 'most', 'all'];

router.get(
  '/',
  authorizeRoles('admin', 'doctor', 'nurse'),
  [
    query('allocation_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('patient_id').optional({ values: 'falsy' }).isInt({ min: 1 }),
    query('date').optional({ values: 'falsy' }).isISO8601(),
  ],
  validate,
  mealLogController.list
);

router.post(
  '/',
  authorizeRoles('nurse'),
  [
    body('allocation_id').optional().isInt({ min: 1 }).withMessage('Valid allocation_id is required'),
    body('patient_id').optional().isInt({ min: 1 }).withMessage('Valid patient_id is required'),
    body('meal_type')
      .isIn(MEAL_TYPES)
      .withMessage('meal_type must be breakfast, lunch, dinner, or snack'),
    body('food_given').trim().notEmpty().withMessage('food_given is required').isLength({ max: 200 }),
    body('amount_eaten')
      .isIn(AMOUNTS)
      .withMessage('amount_eaten must be none, quarter, half, most, or all'),
    body('notes').optional({ values: 'falsy' }).trim(),
  ],
  validate,
  mealLogController.create
);

module.exports = router;
