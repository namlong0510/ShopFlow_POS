import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requirePermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/payment.controller';

const router = Router();

router.post('/', requirePermission('payments:process'), asyncHandler(controller.processPayment));

export default router;
