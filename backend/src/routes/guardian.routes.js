const express = require('express');
const { body, param } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const guardianController = require('../controllers/guardian.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('admin', 'doctor'), guardianController.list);

router.get(
  '/:id',
  authorizeRoles('admin', 'doctor'),
  [param('id').isInt({ min: 1 }).withMessage('Valid guardian id is required')],
  validate,
  guardianController.getById
);

router.post(
  '/',
  authorizeRoles('admin'),
  [
    body('name').trim().notEmpty().withMessage('Guardian name is required').isLength({ max: 100 }),
    body('phone').trim().notEmpty().withMessage('Guardian phone is required').isLength({ max: 20 }),
    body('email').optional({ values: 'falsy' }).isEmail().withMessage('Valid email is required').isLength({ max: 100 }),
    body('relationship').optional({ values: 'falsy' }).trim().isLength({ max: 50 }),
    body('address').optional({ values: 'falsy' }).trim(),
  ],
  validate,
  guardianController.create
);

router.put(
  '/:id',
  authorizeRoles('admin'),
  [
    param('id').isInt({ min: 1 }).withMessage('Valid guardian id is required'),
    body('name').optional().trim().notEmpty().withMessage('Guardian name cannot be empty').isLength({ max: 100 }),
    body('phone').optional().trim().notEmpty().withMessage('Guardian phone cannot be empty').isLength({ max: 20 }),
    body('email').optional({ values: 'falsy' }).isEmail().withMessage('Valid email is required').isLength({ max: 100 }),
    body('relationship').optional({ values: 'falsy' }).trim().isLength({ max: 50 }),
    body('address').optional({ values: 'falsy' }).trim(),
  ],
  validate,
  guardianController.update
);

module.exports = router;
