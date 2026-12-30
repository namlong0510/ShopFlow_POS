import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireDbPermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/product.controller';

const router = Router();

router.get('/', asyncHandler(controller.getProducts));
router.get('/:id', asyncHandler(controller.getProductById));
router.post('/', requireDbPermission('products:write'), asyncHandler(controller.createProduct));
router.put('/:id', requireDbPermission('products:write'), asyncHandler(controller.updateProduct));
router.delete('/:id', requireDbPermission('products:delete'), asyncHandler(controller.deleteProduct));

export default router;
