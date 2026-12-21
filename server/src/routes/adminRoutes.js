import { Router } from 'express';
import {
  getDashboardStats,
  getPropertiesQueue,
  verifyProperty,
  listUsers,
  toggleUserActive,
  deleteUser,
  listKycQueue,
  reviewUserKyc,
  listReports,
  updateReportStatus,
} from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/stats', getDashboardStats);
router.get('/properties', getPropertiesQueue);
router.patch('/properties/:id/verify', verifyProperty);
router.get('/users', listUsers);
router.patch('/users/:id/toggle-active', toggleUserActive);
router.patch('/users/:id/kyc', reviewUserKyc);
router.delete('/users/:id', deleteUser);
router.get('/kyc', listKycQueue);
router.get('/reports', listReports);
router.patch('/reports/:id', updateReportStatus);

export default router;
