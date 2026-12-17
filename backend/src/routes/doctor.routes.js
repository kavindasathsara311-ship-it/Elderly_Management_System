const express = require('express');
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const doctorController = require('../controllers/doctor.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('admin', 'doctor'), doctorController.list);

router.get(
  '/:id',
  authorizeRoles('admin', 'doctor'),
  [param('id').isInt({ min: 1 }).withMessage('Valid doctor id is required')],
  validate,
  doctorController.getById
);

router.post(
  '/',
  authorizeRoles('admin'),
  [
    body('username').trim().notEmpty().withMessage('Username is required').isLength({ min: 3, max: 50 }),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('name').trim().notEmpty().withMessage('Doctor name is required').isLength({ max: 100 }),
    body('specialization').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
  ],
  validate,
  doctorController.create
);

router.put(
  '/:id',
  authorizeRoles('admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid doctor id is required'),
    body('name').optional().trim().notEmpty().withMessage('Doctor name cannot be empty').isLength({ max: 100 }),
    body('specialization').optional({ values: 'falsy' }).trim().isLength({ max: 100 }),
    body('phone').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
    body('is_active').optional().isBoolean().withMessage('is_active must be boolean'),
    body('password').optional({ values: 'falsy' }).isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  validate,
  doctorController.update
);

module.exports = router;
