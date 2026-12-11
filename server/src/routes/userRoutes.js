import express from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  getAllStaff, getStaffById, createStaff, updateStaff,
  deactivateStaff, resetStaffPassword,
} from '../controllers/userController.js';

const router = express.Router();
router.use(protect, requireRole('owner'));

router.get('/', getAllStaff);
router.get('/:id', getStaffById);
router.post('/', createStaff);
router.patch('/:id', updateStaff);
router.delete('/:id', deactivateStaff);
router.patch('/:id/reset-password', resetStaffPassword);

export default router;
