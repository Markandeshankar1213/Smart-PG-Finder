import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  register,
  login,
  logout,
  getMe,
  updatePreferences,
  toggleWishlist,
  sendVerificationOtp,
  verifyEmail,
  forgotPassword,
  resetPassword,
  googleAuth,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 500 : 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many verification attempts. Please wait a few minutes.' },
});

router.post('/register', register);
router.post('/login', login);
router.post('/google', googleAuth);
router.post('/forgot-password', otpLimiter, forgotPassword);
router.post('/reset-password', otpLimiter, resetPassword);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.post('/send-verification-otp', protect, otpLimiter, sendVerificationOtp);
router.post('/verify-email', protect, otpLimiter, verifyEmail);
router.put('/preferences', protect, updatePreferences);
router.post('/wishlist/:propertyId', protect, toggleWishlist);

export default router;
