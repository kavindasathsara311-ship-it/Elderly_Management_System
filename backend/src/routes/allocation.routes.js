const express = require('express');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const allocationController = require('../controllers/allocation.controller');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorizeRoles('admin'),
  [query('date').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid date format (YYYY-MM-DD)')],
  validate,
  allocationController.list
);

router.get('/my-today', authorizeRoles('nurse'), allocationController.myToday);

router.get(
  '/:id',
  authorizeRoles('admin', 'nurse'),
  [param('id').isInt({ min: 1 }).withMessage('Valid allocation id is required')],
  validate,
  allocationController.getById
);

router.post(
  '/',
  authorizeRoles('admin'),
  [
    body('patient_id').isInt({ min: 1 }).withMessage('Valid patient_id is required'),
    body('nurse_id').isInt({ min: 1 }).withMessage('Valid nurse_id is required'),
    body('alloc_date').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid alloc_date (YYYY-MM-DD)'),
  ],
  validate,
  allocationController.create
);

router.put(
  '/:id',
  authorizeRoles('admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid allocation id is required'),
    body('nurse_id').isInt({ min: 1 }).withMessage('Valid nurse_id is required'),
  ],
  validate,
  allocationController.reassign
);

module.exports = router;
