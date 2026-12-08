import { Router } from 'express';
import {
  getAvailableSlots,
  createVisitBooking,
  getMyBookings,
  updateBookingStatus,
} from '../controllers/visitController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/slots/:propertyId', getAvailableSlots);
router.get('/mine', protect, getMyBookings);
router.post('/', protect, authorize('tenant'), createVisitBooking);
router.patch('/:id', protect, updateBookingStatus);

export default router;
