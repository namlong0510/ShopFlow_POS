import { Router } from 'express';
import { asyncHandler } from '../utils/async-handler';
import { requireRoles } from '../middlewares/auth.middleware';
import * as controller from '../controllers/customer.controller';

const router = Router();

router.get('/', requireRoles('admin', 'staff'), asyncHandler(controller.getCustomers));
router.get('/:id', requireRoles('admin', 'staff'), asyncHandler(controller.getCustomerById));
router.post('/', requireRoles('admin', 'staff'), asyncHandler(controller.createCustomer));
router.put('/:id', requireRoles('admin', 'staff'), asyncHandler(controller.updateCustomer));
router.delete('/:id', requireRoles('admin'), asyncHandler(controller.deleteCustomer));

export default router;
