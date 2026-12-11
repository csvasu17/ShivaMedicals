const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');

router.post('/send-otp', authController.sendOtp);
router.post('/verify-otp', authController.verifyOtp);
router.get('/me', requireAuth, authController.getMe);
router.post('/active', requireAuth, authController.updateLastActive);
router.post('/logout-activity', requireAuth, authController.clearLastActive);

module.exports = router;
