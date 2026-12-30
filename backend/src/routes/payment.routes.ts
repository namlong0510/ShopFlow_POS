import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireRoles } from '../middlewares/auth.middleware';
import * as controller from '../controllers/payment.controller';

const router = Router();

router.post('/', requireRoles('admin', 'staff'), asyncHandler(controller.processPayment));

export default router;
