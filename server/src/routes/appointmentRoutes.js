import express from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  getAvailableSlots, getAppointments, getAppointmentById,
  createAppointment, updateAppointment, cancelAppointment,
} from '../controllers/appointmentController.js';

const router = express.Router();
router.use(protect);

// Slot availability is public to all authenticated users
router.get('/slots', getAvailableSlots);

router.get('/', getAppointments);
router.get('/:id', getAppointmentById);
router.post('/', createAppointment);
router.patch('/:id', updateAppointment);
router.delete('/:id', cancelAppointment);

export default router;
