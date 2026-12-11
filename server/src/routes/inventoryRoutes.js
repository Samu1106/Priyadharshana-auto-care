import express from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import {
  getAllInventory, getInventoryItem, createInventoryItem, updateInventoryItem,
  deleteInventoryItem, getInventoryLogs, recordStockAdjustment,
} from '../controllers/inventoryController.js';

const router = express.Router();
router.use(protect);

// Note: /logs and /logs POST must come before /:id to avoid conflict
router.get('/logs', getInventoryLogs);
router.post('/logs', requireRole('owner', 'employee'), recordStockAdjustment);

router.get('/', getAllInventory);
router.get('/:id', getInventoryItem);
router.post('/', requireRole('owner'), createInventoryItem);
router.patch('/:id', requireRole('owner'), updateInventoryItem);
router.delete('/:id', requireRole('owner'), deleteInventoryItem);

export default router;
