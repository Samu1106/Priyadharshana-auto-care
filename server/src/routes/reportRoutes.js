import express from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import { getDashboardMetrics } from '../controllers/reportController.js';

const router = express.Router();

// Only owner can view reports
router.use(protect, requireRole('owner'));

router.get('/dashboard', getDashboardMetrics);

export default router;
