import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requirePermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/category.controller';

const router = Router();

router.get('/', asyncHandler(controller.getCategories));
router.post('/', requirePermission('categories:manage'), asyncHandler(controller.createCategory));

export default router;
