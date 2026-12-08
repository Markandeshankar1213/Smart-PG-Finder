import { Router } from 'express';
import { createReview, getPropertyReviews } from '../controllers/reviewController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/property/:propertyId', getPropertyReviews);
router.post('/', protect, authorize('tenant'), createReview);

export default router;
