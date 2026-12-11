import express from 'express';
import { initiatePayHere, handlePayHereNotify, recordCashPayment, simulatePayHereSuccess } from '../controllers/paymentController.js';
import { protect, requireRole } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/initiate', protect, initiatePayHere);
router.post('/notify', handlePayHereNotify); // PayHere webhook (no protect middleware)
router.post('/local-success', protect, simulatePayHereSuccess); // Local testing only
router.post('/:id/cash', protect, requireRole('owner'), recordCashPayment); // Owner records cash payments

export default router;
