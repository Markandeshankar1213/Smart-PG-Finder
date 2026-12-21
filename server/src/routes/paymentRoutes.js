import { Router } from 'express';
import {
  createTokenOrder,
  verifyTokenPayment,
  handleRazorpayWebhook,
  listMyTokenBookings,
  getBookingReceipt,
} from '../controllers/paymentController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.post('/razorpay/webhook', handleRazorpayWebhook);

router.use(protect);
router.get('/mine', authorize('tenant', 'owner'), listMyTokenBookings);
router.post('/token/order', authorize('tenant'), createTokenOrder);
router.post('/token/verify', authorize('tenant'), verifyTokenPayment);
router.get('/:bookingId/receipt', getBookingReceipt);

export default router;
