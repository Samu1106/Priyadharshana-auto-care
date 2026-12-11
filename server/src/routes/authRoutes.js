import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  registerCustomer,
  registerStaff,
  verifyOTP,
  resendOTP,
  login,
  logout,
  getMe,
  updateProfilePhoto,
  updatePassword,
  updateProfile,
} from '../controllers/authController.js';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import authRateLimiter from '../middleware/rateLimiter.js';

const router = express.Router();

// Apply rate limiter to all auth routes
router.use(authRateLimiter);

router.post('/register', registerCustomer);         // Customer self-register
router.post('/verify-otp', verifyOTP);
router.post('/resend-otp', resendOTP);
router.post('/register-staff', protect, requireRole('owner'), registerStaff); // Staff creation (owner only)
router.post('/login', login);
router.post('/logout', logout);  // No `protect` — must clear cookie even with expired/bad token
router.get('/me', protect, getMe);

router.patch('/profile/photo', protect, updateProfilePhoto);
router.patch('/profile/password', protect, updatePassword);
router.patch('/profile', protect, updateProfile);

export default router;
