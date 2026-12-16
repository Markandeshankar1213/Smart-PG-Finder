import { Router } from 'express';
import {
  publishPublicKey,
  createOrGetConversation,
  listMyConversations,
  getConversationMessages,
  markConversationRead,
  sendEncryptedMessage,
  getUnreadCount,
} from '../controllers/chatController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);

router.put('/keys', publishPublicKey);
router.get('/unread-count', getUnreadCount);
router.get('/conversations', listMyConversations);
router.post('/conversations', createOrGetConversation);
router.get('/conversations/:id/messages', getConversationMessages);
router.post('/conversations/:id/read', markConversationRead);
router.post('/conversations/:id/messages', sendEncryptedMessage);

export default router;
