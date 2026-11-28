import { Router } from 'express';
import { verifyToken, ensureActiveUser } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { UserRole } from '../enums';
import { ChatService } from '../services/ChatService';
import { ChatController } from '../controllers/ChatController';

const router = Router();
const chatService = new ChatService();
const chatController = new ChatController(chatService);

router.use(verifyToken);
router.use(ensureActiveUser);
router.use(requireRole([UserRole.CANDIDATE, UserRole.REZULTER]));

router.get('/contacts', chatController.getContacts);
router.get('/messages/:peerId', chatController.getMessages);
router.post('/messages/:peerId', chatController.sendMessage);

export default router;
