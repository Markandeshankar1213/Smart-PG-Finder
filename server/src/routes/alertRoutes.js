import { Router } from 'express';
import {
  listMyAlerts,
  togglePropertyBedAlert,
  createSearchBedAlert,
  deleteAlert,
} from '../controllers/alertController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.get('/', listMyAlerts);
router.post('/property/:propertyId', togglePropertyBedAlert);
router.post('/search', createSearchBedAlert);
router.delete('/:id', deleteAlert);

export default router;
