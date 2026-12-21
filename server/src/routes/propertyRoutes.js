import { Router } from 'express';
import {
  getDiscoveryMeta,
  listProperties,
  getPropertyById,
  getNearbyEssentials,
  createProperty,
  getMyProperties,
  updateProperty,
  updateBedCount,
  flagProperty,
  deleteProperty,
} from '../controllers/propertyController.js';
import { protect, optionalProtect, authorize } from '../middleware/auth.js';
import { uploadMiddleware } from '../services/uploadService.js';

const router = Router();

router.get('/meta', getDiscoveryMeta);
router.get('/', optionalProtect, listProperties);
router.get('/owner/mine', protect, authorize('owner', 'admin'), getMyProperties);
router.get('/:id/nearby', getNearbyEssentials);
router.get('/:id', optionalProtect, getPropertyById);

const propertyUploadFields = uploadMiddleware.fields([
  { name: 'images', maxCount: 8 },
  { name: 'verificationDoc', maxCount: 1 },
]);

router.post(
  '/',
  protect,
  authorize('owner', 'admin'),
  propertyUploadFields,
  createProperty
);
router.put(
  '/:id',
  protect,
  authorize('owner', 'admin'),
  propertyUploadFields,
  updateProperty
);
router.patch('/:id/beds', protect, authorize('owner', 'admin'), updateBedCount);
router.post('/:id/flag', protect, flagProperty);
router.delete('/:id', protect, authorize('owner', 'admin'), deleteProperty);

export default router;
