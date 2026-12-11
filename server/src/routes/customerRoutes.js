import express from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  getAllCustomers, getCustomerById, createCustomerByStaff,
  updateCustomer, getCustomerVehicles, deleteCustomer
} from '../controllers/customerController.js';

const router = express.Router();
router.use(protect);

router.get('/', requireRole('owner', 'employee'), getAllCustomers);
router.post('/', requireRole('owner'), createCustomerByStaff);
router.get('/:id', getCustomerById);
router.patch('/:id', updateCustomer);
router.delete('/:id', requireRole('owner'), deleteCustomer);
router.get('/:id/vehicles', getCustomerVehicles);

export default router;
