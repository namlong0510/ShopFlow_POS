import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requirePermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/customer.controller';

const router = Router();

router.get('/', requirePermission('customers:read'), asyncHandler(controller.getCustomers));
router.get('/:id', requirePermission('customers:read'), asyncHandler(controller.getCustomerById));
router.post('/', requirePermission('customers:create'), asyncHandler(controller.createCustomer));
router.put('/:id', requirePermission('customers:update'), asyncHandler(controller.updateCustomer));
router.delete('/:id', requirePermission('customers:delete'), asyncHandler(controller.deleteCustomer));

export default router;
