import { Router } from 'express';
import {
  register,
  login,
  logout,
  getMe,
  updatePreferences,
  toggleWishlist,
} from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout);
router.get('/me', protect, getMe);
router.put('/preferences', protect, updatePreferences);
router.post('/wishlist/:propertyId', protect, toggleWishlist);

export default router;
