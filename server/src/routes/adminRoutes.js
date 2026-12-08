import { Router } from 'express';
import {
  getDashboardStats,
  getPropertiesQueue,
  verifyProperty,
  listUsers,
  toggleUserActive,
  deleteUser,
} from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/stats', getDashboardStats);
router.get('/properties', getPropertiesQueue);
router.patch('/properties/:id/verify', verifyProperty);
router.get('/users', listUsers);
router.patch('/users/:id/toggle-active', toggleUserActive);
router.delete('/users/:id', deleteUser);

export default router;
