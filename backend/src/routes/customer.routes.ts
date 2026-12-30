import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireDbPermission } from '../middlewares/permission.middleware';
import * as controller from '../controllers/customer.controller';

const router = Router();

router.get('/', requireDbPermission('customers:read'), asyncHandler(controller.getCustomers));
router.get('/:id', requireDbPermission('customers:read'), asyncHandler(controller.getCustomerById));
router.post('/', requireDbPermission('customers:write'), asyncHandler(controller.createCustomer));
router.put('/:id', requireDbPermission('customers:write'), asyncHandler(controller.updateCustomer));
router.delete('/:id', requireDbPermission('customers:delete'), asyncHandler(controller.deleteCustomer));

export default router;
