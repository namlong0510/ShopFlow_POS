import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireDbPermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/payment.controller';

const router = Router();

router.post('/', requireDbPermission('payments:write'), asyncHandler(controller.processPayment));

export default router;
