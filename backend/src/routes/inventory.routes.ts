import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireDbPermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/inventory.controller';

const router = Router();

router.get('/low-stock', requireDbPermission('inventory:read'), asyncHandler(controller.getLowStock));
router.patch('/:productId/adjust', requireDbPermission('inventory:adjust'), asyncHandler(controller.adjustStock));

export default router;
