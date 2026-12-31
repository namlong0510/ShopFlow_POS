import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requirePermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/product.controller';

const router = Router();

// Public catalog reads strip cost & stock automatically inside controller
router.get('/', asyncHandler(controller.getProducts));
router.get('/:id', asyncHandler(controller.getProductById));

router.post('/', requirePermission('products:create'), asyncHandler(controller.createProduct));
router.put('/:id', requirePermission('products:update'), asyncHandler(controller.updateProduct));
router.delete('/:id', requirePermission('products:delete'), asyncHandler(controller.deleteProduct));

export default router;
