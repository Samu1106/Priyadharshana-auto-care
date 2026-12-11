import Invoice from '../models/Invoice.js';
import JobCard from '../models/JobCard.js';
import { z } from 'zod';

const paymentSchema = z.object({
  amount: z.number().min(0.01),
  method: z.string().min(1),
  notes: z.string().optional(),
});

const markAsPaidSchema = z.object({
  method: z.string().min(1),
  notes: z.string().optional(),
});

const invoiceGenSchema = z.object({
  jobCardId: z.string(),
  labourCharge: z.number().min(0, 'Labour charge cannot be negative'),
  discount: z.number().min(0, 'Discount cannot be negative').default(0),
  additionalFees: z.number().min(0, 'Additional fees cannot be negative').default(0),
});

export const getInvoices = async (req, res, next) => {
  try {
    const { status, customerId, search, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (status) filter.paymentStatus = status;
    if (customerId) filter.customerId = customerId;
    
    // For customers, enforce viewing only their own
    if (req.user.role === 'customer') {
      filter.customerId = req.user._id;
    }

    const skip = (Number(page) - 1) * Number(limit);
    let query = Invoice.find(filter)
      .populate('customerId', 'name email phone')
      .populate({
        path: 'jobCardId',
        populate: { path: 'vehicleId' }
      })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const invoices = await query;
    const total = await Invoice.countDocuments(filter);

    // Client-side search filter (by customer name)
    const filtered = search
      ? invoices.filter(inv =>
          inv.customerId?.name?.toLowerCase().includes(search.toLowerCase())
        )
      : invoices;

    res.json({
      success: true,
      data: filtered,
      pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / Number(limit)) }
    });
  } catch (err) { next(err); }
};

export const getInvoiceById = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id)
      .populate('customerId', 'name email phone')
      .populate({
        path: 'jobCardId',
        populate: { path: 'vehicleId' }
      })
      .populate('payments.recordedBy', 'name');
      
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    
    if (req.user.role === 'customer' && invoice.customerId._id.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Forbidden' });
    }
    
    res.json({ success: true, data: invoice });
  } catch (err) { next(err); }
};

export const generateInvoice = async (req, res, next) => {
  try {
    const data = invoiceGenSchema.parse(req.body);
    const jobCard = await JobCard.findById(data.jobCardId)
      .populate('customerId')
      .populate('vehicleId');
    
    if (!jobCard) return res.status(404).json({ success: false, message: 'Job Card not found' });
    
    // Check if invoice already exists
    const existing = await Invoice.findOne({ jobCardId: jobCard._id });
    if (existing) return res.status(400).json({ success: false, message: 'Invoice already exists for this Job Card' });

    const lineItems = [];
    
    // Add parts from JobCard
    if (jobCard.partsApproval?.parts?.length > 0) {
      jobCard.partsApproval.parts.forEach(p => {
        lineItems.push({
          description: p.name,
          type: 'part',
          quantity: p.quantity,
          unitPrice: p.unitPrice,
          total: p.quantity * p.unitPrice
        });
      });
    }

    // Add labor
    lineItems.push({
      description: 'Labour Charges',
      type: 'labor',
      quantity: 1,
      unitPrice: data.labourCharge,
      total: data.labourCharge
    });

    // Add additional fees
    if (data.additionalFees > 0) {
      lineItems.push({
        description: 'Additional Fees / Lathe / Scanning',
        type: 'other',
        quantity: 1,
        unitPrice: data.additionalFees,
        total: data.additionalFees
      });
    }

    const subtotal = lineItems.reduce((sum, item) => sum + item.total, 0);
    const partsTotal = lineItems.filter(i => i.type === 'part').reduce((sum, item) => sum + item.total, 0);
    
    // Total = labor + parts + other - discount + tax
    const taxableAmount = Math.max(0, subtotal - data.discount);
    const taxRate = 0; // 0% tax for now or adjust as needed
    const taxAmount = (taxableAmount * taxRate) / 100;
    const totalAmount = taxableAmount + taxAmount;

    const count = await Invoice.countDocuments();
    const invNo = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

    const invoice = await Invoice.create({
      invoiceNumber: invNo,
      jobCardId: jobCard._id,
      customerId: jobCard.customerId,
      lineItems,
      labourCharge: data.labourCharge,
      additionalFees: data.additionalFees,
      partsTotal,
      discount: data.discount,
      subtotal,
      taxRate,
      taxAmount,
      totalAmount,
      paidAmount: 0
    });

    res.status(201).json({ success: true, message: 'Invoice generated', data: invoice });
  } catch (err) { 
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err); 
  }
};

export const recordPayment = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    
    const data = paymentSchema.parse(req.body);
    
    if (invoice.paymentStatus === 'PAID') {
      return res.status(400).json({ success: false, message: 'Invoice is already fully paid' });
    }

    invoice.payments.push({
      amount: data.amount,
      method: data.method,
      notes: data.notes,
      recordedBy: req.user._id
    });
    
    invoice.paidAmount += data.amount;
    
    if (!invoice.paymentMethod) invoice.paymentMethod = data.method;
    else if (invoice.paymentMethod !== data.method) invoice.paymentMethod = 'mixed';

    await invoice.save(); // triggers pre-save hook for status updates

    // If fully paid, set JobCard milestone to "Ready for Pickup"
    if (invoice.paymentStatus === 'PAID') {
      const jobCard = await JobCard.findById(invoice.jobCardId).populate('customerId', 'name email');
      if (jobCard && jobCard.currentMilestone?.stage !== 'Ready for Pickup' && jobCard.currentMilestone?.stage !== 'Completed') {
        jobCard.currentMilestone = { stage: 'Ready for Pickup', percentage: 95, updatedAt: new Date() };
        jobCard.actualCompletionDate = new Date();
        jobCard.milestoneHistory.push({
          stage: 'Ready for Pickup',
          percentage: 95,
          updatedBy: req.user._id,
          timestamp: new Date(),
          notes: 'Invoice settled. Vehicle is ready for pickup.',
        });
        await jobCard.save();
        
        // Optionally trigger pickup email or notification here if needed
        // Since we are decoupling, the email could be triggered via the service function if required
      }
    }

    res.json({ success: true, message: 'Payment recorded', data: invoice });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

/**
 * Mark invoice as fully paid in one operation (manual payment by staff/owner).
 * Pays off the entire remaining balance instantly.
 */
export const markAsPaid = async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });

    if (invoice.paymentStatus === 'PAID') {
      return res.status(400).json({ success: false, message: 'Invoice is already fully paid' });
    }

    const data = markAsPaidSchema.parse(req.body);
    const remainingBalance = invoice.totalAmount - invoice.paidAmount;

    invoice.payments.push({
      amount: remainingBalance,
      method: data.method,
      notes: data.notes || `Manual payment — ${data.method.replace('_', ' ')}`,
      recordedBy: req.user._id,
    });

    invoice.paidAmount = invoice.totalAmount; // full payment
    invoice.paymentMethod = data.method.toUpperCase() === 'CASH' ? 'CASH' : 'ONLINE';
    invoice.paymentStatus = 'PAID';
    invoice.balanceDue = 0;

    await invoice.save();

    // Set JobCard milestone to "Ready for Pickup"
    const jobCard = await JobCard.findById(invoice.jobCardId).populate('customerId', 'name email');
    if (jobCard && jobCard.currentMilestone?.stage !== 'Ready for Pickup' && jobCard.currentMilestone?.stage !== 'Completed') {
      jobCard.currentMilestone = { stage: 'Ready for Pickup', percentage: 95, updatedAt: new Date() };
      jobCard.actualCompletionDate = new Date();
      jobCard.milestoneHistory.push({
        stage: 'Ready for Pickup',
        percentage: 95,
        updatedBy: req.user._id,
        timestamp: new Date(),
        notes: 'Invoice manually settled. Vehicle is ready for pickup.',
      });
      await jobCard.save();
    }

    res.json({ success: true, message: 'Invoice marked as paid', data: invoice });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};
