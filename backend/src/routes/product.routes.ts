import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireRoles } from '../middlewares/auth.middleware';
import * as controller from '../controllers/product.controller';

const router = Router();

router.get('/', asyncHandler(controller.getProducts));
router.get('/:id', asyncHandler(controller.getProductById));
router.post('/', requireRoles('admin'), asyncHandler(controller.createProduct));
router.put('/:id', requireRoles('admin'), asyncHandler(controller.updateProduct));
router.delete('/:id', requireRoles('admin'), asyncHandler(controller.deleteProduct));

export default router;
