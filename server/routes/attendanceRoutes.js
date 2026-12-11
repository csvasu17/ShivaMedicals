const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { ROLES, requireAuth, requireRole } = require('../middleware/auth');

router.use(requireAuth, requireRole(ROLES.ADMIN));

router.get('/', attendanceController.getAttendanceByDate);
router.post('/mark', attendanceController.markAttendance);

module.exports = router;
