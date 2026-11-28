import { Router } from 'express';
import { verifyToken, ensureActiveUser } from '../middleware/auth.middleware';
import { NotificationService } from '../services/NotificationService';
import { NotificationController } from '../controllers/NotificationController';

const router = Router();
const notificationService = new NotificationService();
const notificationController = new NotificationController(notificationService);

router.use(verifyToken);
router.use(ensureActiveUser);

router.get('/', notificationController.getMyNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', notificationController.markAsRead);

export default router;
