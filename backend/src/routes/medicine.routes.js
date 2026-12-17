const express = require('express');
const { body } = require('express-validator');
const validate = require('../middleware/validate');
const { authenticate, authorizeRoles } = require('../middleware/auth');
const medicineController = require('../controllers/medicine.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', authorizeRoles('admin', 'doctor', 'nurse'), medicineController.list);

router.post(
  '/',
  authorizeRoles('admin', 'doctor'),
  [
    body('name').trim().notEmpty().withMessage('Medicine name is required').isLength({ max: 100 }),
    body('unit').optional({ values: 'falsy' }).trim().isLength({ max: 20 }),
  ],
  validate,
  medicineController.create
);

module.exports = router;
