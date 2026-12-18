const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const c = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');
const { validateRegistration, validateLogin } = require('../middleware/validate');

// Strict rate limiter for OTP (5 requests per 15 min per IP)
const otpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { message: 'Too many OTP requests. Please wait 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false
});

// Login rate limiter (10 attempts per 15 min per IP)
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { message: 'Too many login attempts. Please try again later.' },
    standardHeaders: true,
    legacyHeaders: false
});

// OTP endpoints
router.post('/send-otp', otpLimiter, c.sendOtp);
router.get('/debug-email', protect, authorize('admin'), c.debugEmail); // Admin-only debug route
router.post('/verify-register', otpLimiter, c.verifyOtpAndRegister);

// Auth endpoints
router.post('/register', validateRegistration, c.register);
router.post('/login', loginLimiter, validateLogin, c.login);
router.post('/forgot-password', otpLimiter, c.forgotPassword);
router.post('/change-password', protect, c.changePassword);
router.get('/profile', protect, c.getProfile);
router.get('/users', protect, authorize('admin'), c.getAllUsers);
router.post('/create-doctor-account', protect, authorize('admin'), c.createDoctorAccount);

module.exports = router;
