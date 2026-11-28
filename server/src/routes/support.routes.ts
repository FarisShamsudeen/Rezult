import { Router } from 'express';
import { verifyToken, ensureActiveUser } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/role.middleware';
import { UserRole } from '../enums';
import { SupportService } from '../services/SupportService';
import { SupportController } from '../controllers/SupportController';

const router = Router();
const supportService = new SupportService();
const supportController = new SupportController(supportService);

router.use(verifyToken);
router.use(ensureActiveUser);

router.post('/', requireRole([UserRole.CANDIDATE, UserRole.REZULTER]), supportController.create);
router.get('/my', requireRole([UserRole.CANDIDATE, UserRole.REZULTER]), supportController.getMyTickets);
router.get('/rezulter-inbox', requireRole(UserRole.REZULTER), supportController.getRezulterInbox);
router.get('/all', requireRole(UserRole.SUPER_ADMIN), supportController.getAllTickets);
router.patch('/:id/status', requireRole([UserRole.REZULTER, UserRole.SUPER_ADMIN]), supportController.updateStatus);
router.post('/:id/messages', requireRole([UserRole.CANDIDATE, UserRole.REZULTER, UserRole.SUPER_ADMIN]), supportController.addMessage);

export default router;
