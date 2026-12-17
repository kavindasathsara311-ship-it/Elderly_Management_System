const express = require('express');
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const nurseController = require('../controllers/nurse.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('admin'), nurseController.list);

router.get(
  '/:id',
  authorizeRoles('admin'),
  [param('id').isInt({ min: 1 }).withMessage('Valid nurse id is required')],
  validate,
  nurseController.getById
);

router.post(
  '/',
  authorizeRoles('admin'),
  [
    body('username').trim().notEmpty().withMessage('Username is required').isLength({ min: 3, max: 50 }),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('name').trim().notEmpty().withMessage('Nurse name is required').isLength({ max: 100 }),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
    body('shift').optional({ values: 'falsy' }).isIn(['day', 'night']).withMessage('Shift must be day or night'),
    body('is_available').optional().isBoolean().withMessage('is_available must be boolean'),
  ],
  validate,
  nurseController.create
);

router.put(
  '/:id',
  authorizeRoles('admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid nurse id is required'),
    body('name').optional().trim().notEmpty().withMessage('Nurse name cannot be empty').isLength({ max: 100 }),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
    body('shift').optional({ values: 'falsy' }).isIn(['day', 'night']).withMessage('Shift must be day or night'),
    body('is_available').optional().isBoolean().withMessage('is_available must be boolean'),
    body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
    body('password').optional({ values: 'falsy' }).isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  nurseController.update
);

module.exports = router;
