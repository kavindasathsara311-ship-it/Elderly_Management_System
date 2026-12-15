const express = require('express');
const db = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const { TIMEZONE } = require('../utils/date');
const authRoutes = require('./auth.routes');
const guardianRoutes = require('./guardian.routes');
const patientRoutes = require('./patient.routes');
const doctorRoutes = require('./doctor.routes');
const nurseRoutes = require('./nurse.routes');
const medicineRoutes = require('./medicine.routes');
const medicalReportRoutes = require('./medicalReport.routes');
const prescriptionRoutes = require('./prescription.routes');
const careRequirementRoutes = require('./careRequirement.routes');
const allocationRoutes = require('./allocation.routes');
const mealLogRoutes = require('./mealLog.routes');
const medicineLogRoutes = require('./medicineLog.routes');
const notificationRoutes = require('./notification.routes');

const router = express.Router();

router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    const dbInfo = await db.testConnection();
    return sendSuccess(res, {
      message: 'CareConnect API is healthy',
      data: {
        status: 'ok',
        timezone: TIMEZONE,
        database: dbInfo.database,
        colomboNow: dbInfo.colombo_now,
        colomboToday: dbInfo.colombo_today,
      },
    });
  })
);

router.use('/auth', authRoutes);
router.use('/guardians', guardianRoutes);
router.use('/patients', patientRoutes);
router.use('/doctors', doctorRoutes);
router.use('/nurses', nurseRoutes);
router.use('/medicines', medicineRoutes);
router.use('/medical-reports', medicalReportRoutes);
router.use('/prescriptions', prescriptionRoutes);
router.use('/care-requirements', careRequirementRoutes);
router.use('/allocations', allocationRoutes);
router.use('/meal-logs', mealLogRoutes);
router.use('/medicine-logs', medicineLogRoutes);
router.use('/notifications', notificationRoutes);

module.exports = router;
