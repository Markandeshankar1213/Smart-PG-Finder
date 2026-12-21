import { Router } from 'express';
import {
  listRoommatePosts,
  getMyRoommateWorkspace,
  upsertMyRoommatePost,
  sendRoommateRequest,
  respondToRoommateRequest,
  cancelRoommateRequest,
} from '../controllers/roommateController.js';
import { protect, optionalProtect, authorize } from '../middleware/auth.js';

const router = Router();

router.get('/', optionalProtect, listRoommatePosts);

router.use(protect, authorize('tenant'));
router.get('/mine', getMyRoommateWorkspace);
router.put('/mine', upsertMyRoommatePost);
router.post('/:postId/request', sendRoommateRequest);
router.patch('/requests/:requestId', respondToRoommateRequest);
router.delete('/requests/:requestId', cancelRoommateRequest);

export default router;
