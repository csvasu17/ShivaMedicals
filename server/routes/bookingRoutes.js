const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { optionalAuth } = require('../middleware/auth');
const { rateLimit } = require('../middleware/rateLimit');
const { normalizePhone } = require('../utils/privacy');

// Patient lookup/cancel is keyed on phone + token number (a small number space),
// so cap guesses per phone and per IP.
const patientLimiterByPhone = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    keyFn: (req) => `phone:${normalizePhone(req.body?.phone)}`,
    message: 'Too many attempts for this phone number. Please try again in an hour or contact the clinic.'
});
const patientLimiterByIp = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: 'Too many attempts. Please try again later.'
});

router.get('/liveboard', bookingController.getLiveBoard);
router.get('/doctors', bookingController.getDoctors);
router.get('/sessions/:doctorId', bookingController.getSessions);
router.get('/availability', bookingController.getAvailability);
router.post('/bookings', optionalAuth, bookingController.createBooking);
router.post('/bookings/lookup', patientLimiterByIp, patientLimiterByPhone, bookingController.lookupBooking);
router.post('/bookings/cancel', patientLimiterByIp, patientLimiterByPhone, bookingController.cancelBooking);
router.get('/queue/live/:sessionId/:date', bookingController.getLiveQueue);
router.get('/queue/next/:sessionId/:date', bookingController.getNextQueue);
router.get('/settings', bookingController.getSystemSettings);
router.get('/sessions/:sessionId/restrictions', bookingController.getSessionRestriction);

module.exports = router;
