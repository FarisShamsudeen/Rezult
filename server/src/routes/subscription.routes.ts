import { Router } from 'express';
import { verifyToken, ensureActiveUser } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { UserRole } from '../enums';
import { SubscriptionService } from '../services/SubscriptionService';
import { SubscriptionController } from '../controllers/SubscriptionController';

const router = Router();
const subscriptionService = new SubscriptionService();
const subscriptionController = new SubscriptionController(subscriptionService);

router.use(verifyToken);
router.use(ensureActiveUser);
router.use(requireRole([UserRole.REZULTER, UserRole.SUPER_ADMIN]));

router.get('/me', subscriptionController.getMySubscription);
router.post('/checkout', subscriptionController.checkout);

export default router;
