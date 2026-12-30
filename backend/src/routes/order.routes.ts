import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireRoles } from '../middlewares/auth.middleware';
import * as controller from '../controllers/order.controller';

const router = Router();

router.get('/', requireRoles('admin', 'staff'), asyncHandler(controller.getOrders));
router.post('/', requireRoles('admin', 'staff'), asyncHandler(controller.createOrder));

export default router;
