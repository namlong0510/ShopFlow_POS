import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireAuth } from '../middlewares/auth.middleware';
import * as controller from '../controllers/auth.controller';

const router = Router();

router.post('/login', asyncHandler(controller.login));
router.post('/register', asyncHandler(controller.register));
router.post('/reset-password-by-phone', asyncHandler(controller.resetPasswordByPhone));
router.get('/me', requireAuth, asyncHandler(controller.me));
router.post('/change-password', requireAuth, asyncHandler(controller.changePassword));

export default router;
