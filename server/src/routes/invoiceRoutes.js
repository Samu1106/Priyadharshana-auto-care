import express from 'express';
import { protect, requireRole } from '../middleware/authMiddleware.js';
import { getInvoices, getInvoiceById, generateInvoice, recordPayment, markAsPaid } from '../controllers/invoiceController.js';

const router = express.Router();
router.use(protect);

router.get('/', getInvoices);
router.post('/', requireRole('owner'), generateInvoice);
router.get('/:id', getInvoiceById);
router.patch('/:id/payment', requireRole('owner'), recordPayment);
router.patch('/:id/mark-paid', requireRole('owner'), markAsPaid);

export default router;
