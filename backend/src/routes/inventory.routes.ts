import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireRoles } from '../middlewares/auth.middleware';
import * as controller from '../controllers/inventory.controller';

const router = Router();

router.get('/low-stock', requireRoles('admin', 'staff'), asyncHandler(controller.getLowStock));
router.patch('/:productId/adjust', requireRoles('admin', 'staff'), asyncHandler(controller.adjustStock));

export default router;
