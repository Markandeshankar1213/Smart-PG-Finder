import { Router } from 'express';
import {
  submitKyc,
  createSafetyReport,
  toggleBlockUser,
} from '../controllers/trustController.js';
import { protect } from '../middleware/auth.js';
import { uploadMiddleware } from '../services/uploadService.js';

const router = Router();

router.use(protect);
router.post('/kyc', uploadMiddleware.single('document'), submitKyc);
router.post('/report', createSafetyReport);
router.post('/block/:userId', toggleBlockUser);

export default router;
