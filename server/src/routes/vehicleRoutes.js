import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { getVehicles, getVehicleById, addVehicle, updateVehicle, deleteVehicle } from '../controllers/vehicleController.js';

const router = express.Router();
router.use(protect);

router.get('/', getVehicles);
router.get('/:id', getVehicleById);
router.post('/', addVehicle);
router.patch('/:id', updateVehicle);
router.delete('/:id', deleteVehicle);

export default router;
