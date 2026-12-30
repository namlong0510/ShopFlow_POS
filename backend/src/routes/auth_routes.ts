import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireAuth } from '../middlewares/auth.middleware';
import * as controller from '../controllers/auth.controller';

const router = Router();

router.post('/login', asyncHandler(controller.login));
router.post('/register', asyncHandler(controller.register));
router.get('/me', requireAuth, asyncHandler(controller.me));

export default router;