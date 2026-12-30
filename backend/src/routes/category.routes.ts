import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireRoles } from '../middlewares/auth.middleware';
import * as controller from '../controllers/category.controller';

const router = Router();

router.get('/', asyncHandler(controller.getCategories));
router.post('/', requireRoles('admin'), asyncHandler(controller.createCategory));

export default router;
