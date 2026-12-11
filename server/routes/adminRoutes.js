const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const authController = require('../controllers/authController');
const { ROLES, requireAuth, requireRole } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');

const ADMIN = requireRole(ROLES.ADMIN);
const FRONT_DESK = requireRole(ROLES.FRONT_DESK);
const ANY_STAFF = requireRole(ROLES.ANY_STAFF);

// Brute-force protection: per IP+username, and a looser per-IP cap.
const loginLimiterByUser = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    keyFn: (req) => `${req.ip}|${String(req.body?.username || '').toLowerCase()}`,
    message: 'Too many login attempts. Please try again in 15 minutes.'
});
const loginLimiterByIp = rateLimit({ windowMs: 15 * 60 * 1000, max: 30 });

// ---- Public ----
router.post('/login', loginLimiterByIp, loginLimiterByUser, authController.adminLogin);
// Used by the public booking form to grey out absent doctors; returns no patient data.
router.get('/doctors/:id/availability', adminController.getDoctorAvailability);

// ---- Everything below requires a valid staff token ----
router.use(requireAuth);

// Queue / bookings
router.get('/bookings', ANY_STAFF, adminController.getBookings);
router.get('/stats', ANY_STAFF, adminController.getDashboardStats);
router.put('/bookings/:id/status', ANY_STAFF, adminController.updateBookingStatus);
router.put('/bookings/:id/checkin', FRONT_DESK, adminController.checkInBooking);
router.put('/bookings/:id/reactivate', FRONT_DESK, adminController.reactivateBooking);
router.put('/bookings/:id/payment', FRONT_DESK, adminController.updatePaymentStatus);
router.put('/bookings/:id', FRONT_DESK, adminController.updateBooking);
router.delete('/bookings/:id', ADMIN, adminController.deleteBooking);
router.post('/queue/call-next', FRONT_DESK, adminController.callNext);

// Staff management
router.get('/staff', ADMIN, adminController.getStaff);
router.get('/staff/active', ADMIN, adminController.getActiveStaff);
router.post('/staff', ADMIN, adminController.addStaff);
router.put('/staff/:id', ADMIN, adminController.updateStaff);
router.delete('/staff/:id', ADMIN, adminController.deleteStaff);

// Doctor management
router.get('/doctors', ANY_STAFF, adminController.getDoctors);
router.post('/doctors', ADMIN, adminController.addDoctor);
router.put('/doctors/:id', ADMIN, adminController.updateDoctor);
router.put('/doctors/:id/availability', ADMIN, adminController.toggleDoctorAvailability);
router.delete('/doctors/:id', ADMIN, adminController.deleteDoctor);
router.get('/doctor-types', ANY_STAFF, adminController.getDoctorTypes);
router.post('/doctor-types', ADMIN, adminController.addDoctorType);

// Attendance & settings
router.get('/attendance', ADMIN, adminController.getAttendance);
router.get('/attendance/report', ADMIN, adminController.getAttendanceReport);
router.post('/attendance', ADMIN, adminController.markAttendance);
router.post('/attendance/bulk', ADMIN, adminController.submitBulkAttendance);
router.put('/settings', ADMIN, adminController.updateSystemSettings);
router.put('/sessions/:sessionId/restrictions', ADMIN, adminController.updateSessionRestriction);

module.exports = router;
