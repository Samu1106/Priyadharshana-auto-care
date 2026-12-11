import { z } from 'zod';
import JobCard, { MILESTONES } from '../models/JobCard.js';
import Appointment from '../models/Appointment.js';
import Customer from '../models/Customer.js';
import Vehicle from '../models/Vehicle.js';
import Inventory from '../models/Inventory.js';
import InventoryLog from '../models/InventoryLog.js';
import { sendReadyForPickupEmail, sendPartsApprovalEmail, sendServiceStatusUpdateEmail } from '../services/emailService.js';
import { sendSMS } from '../utils/smsUtils.js';
import { generateApprovalToken, verifyToken } from '../utils/tokenUtils.js';
import { checkAndEmitLowStock } from '../utils/lowStockUtils.js';
import Invoice from '../models/Invoice.js';
import { generateInvoiceNumber } from '../utils/invoiceNumberGen.js';
import Notification from '../models/Notification.js';


// ─── GET /api/v1/jobcards ────────────────────────────────────────────────────
export const getJobCards = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20, search } = req.query;
    const filter = {};

    // Role-based filtering
    if (req.user.role === 'customer') {
      // req.user IS the Customer document (loaded by Customer.findById in protect middleware)
      // Use _id directly — no email re-lookup needed
      filter.customerId = req.user._id;
    } else if (req.user.role === 'employee') {
      // Mechanics see only job cards assigned to them
      filter.mechanicId = req.user._id;
    }
    // Owners see all job cards

    if (status) filter['currentMilestone.stage'] = status;

    const skip = (Number(page) - 1) * Number(limit);
    const [jobCards, total] = await Promise.all([
      JobCard.find(filter)
        .populate('customerId', 'name email phone')
        .populate('vehicleId', 'make model year registrationNumber color')
        .populate('mechanicId', 'name role specializations')
        .populate('appointmentId', 'date timeSlot services')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      JobCard.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: jobCards,
      pagination: {
        total,
        page: Number(page),
        limit: Number(limit),
        pages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/v1/jobcards/:id ────────────────────────────────────────────────
export const getJobCardById = async (req, res, next) => {
  try {
    const jobCard = await JobCard.findById(req.params.id)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'make model year registrationNumber color vin fuelType mileage')
      .populate('mechanicId', 'name role specializations phone')
      .populate('appointmentId', 'date timeSlot services description images')
      .populate('milestoneHistory.updatedBy', 'name role');

    if (!jobCard) {
      res.status(404);
      throw new Error('Job card not found');
    }

    // Customers can only view their own job cards
    if (req.user.role === 'customer') {
      // req.user._id IS the Customer _id (protect middleware loads Customer doc directly)
      if (jobCard.customerId._id.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('Access denied');
      }
    }

    // Employees can only access their assigned job cards
    if (req.user.role === 'employee' && jobCard.mechanicId?._id.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('Access denied');
    }

    res.json({ success: true, data: jobCard });
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/v1/jobcards/:id/milestone ───────────────────────────────────
const milestoneSchema = z.object({
  stage: z.string().min(1),
  notes: z.string().max(500).optional(),
});

export const updateMilestone = async (req, res, next) => {
  try {
    const data = milestoneSchema.parse(req.body);

    const jobCard = await JobCard.findById(req.params.id)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'make model registrationNumber');

    if (!jobCard) {
      res.status(404);
      throw new Error('Job card not found');
    }

    // Only mechanics assigned to this job card or owners may update
    if (
      req.user.role === 'employee' &&
      jobCard.mechanicId.toString() !== req.user._id.toString()
    ) {
      res.status(403);
      throw new Error('You are not assigned to this job card');
    }

    // Find the milestone definition to get the percentage
    const milestoneDef = MILESTONES.find((m) => m.stage === data.stage);
    if (!milestoneDef) {
      res.status(400);
      throw new Error('Invalid milestone stage');
    }

    // Update current milestone
    // Validation: Cannot mark as Ready for Pickup or Completed if tasks are pending
    // Validation: Cannot mark as Ready for Pickup or Completed if tasks are pending
    if (['Ready for Pickup', 'Completed'].includes(data.stage)) {
      const hasTasks = jobCard.tasks && jobCard.tasks.length > 0;
      if (hasTasks && jobCard.overallProgress < 100) {
        res.status(400);
        throw new Error(`Cannot update to ${data.stage} because there are pending tasks.`);
      }
    }

    // Validation: Cannot mark as Completed without a PAID invoice
    if (data.stage === 'Completed') {
      const invoice = await Invoice.findOne({ jobCardId: jobCard._id });
      if (!invoice) {
        res.status(400);
        throw new Error('Cannot complete job: No invoice generated for this vehicle.');
      }
      if (invoice.paymentStatus !== 'PAID') {
        res.status(400);
        throw new Error('Cannot complete job: Invoice is not fully paid yet.');
      }
    }

    jobCard.currentMilestone = {
      stage: data.stage,
      percentage: milestoneDef.percentage,
      updatedAt: new Date(),
    };

    // Push to history
    jobCard.milestoneHistory.push({
      stage: data.stage,
      percentage: milestoneDef.percentage,
      updatedBy: req.user._id,
      timestamp: new Date(),
      notes: data.notes || '',
    });

    // Set actual completion date when Ready for Pickup
    if (data.stage === 'Ready for Pickup') {
      jobCard.actualCompletionDate = new Date();
    }

    await jobCard.save();

    // ── Emit Socket.io event to job card room ──
    if (req.io) {
      req.io.to(`jobcard:${jobCard._id}`).emit('milestone:updated', {
        jobCardId: jobCard._id,
        stage: data.stage,
        percentage: milestoneDef.percentage,
        notes: data.notes || '',
        updatedBy: req.user.name || req.user.email,
        timestamp: new Date().toISOString(),
      });

      // Also notify owner dashboard
      req.io.to('owner-dashboard').emit('milestone:updated', {
        jobCardId: jobCard._id,
        customerName: jobCard.customerId?.name,
        stage: data.stage,
        percentage: milestoneDef.percentage,
      });
      
      // Personal notification to customer
      const vehicleMake = jobCard.vehicleId ? jobCard.vehicleId.make : 'vehicle';
      const notif = await Notification.create({
        customerId: jobCard.customerId?._id || jobCard.customerId,
        title: 'Repair Update',
        message: `🔧 Update: Your ${vehicleMake} repair stage is now ${data.stage}.`,
        type: 'job_card'
      });
      req.io.to(`customer:${notif.customerId}`).emit('notification:new', notif);
    }

    // ── Send service status update email for ALL milestone transitions ──
    if (jobCard.customerId?.email) {
      // Format estimated completion date if set
      const etaString = jobCard.estimatedCompletionDate
        ? new Date(jobCard.estimatedCompletionDate).toLocaleString('en-LK', {
            weekday: 'short', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit',
          })
        : undefined;

      sendServiceStatusUpdateEmail({
        to:                  jobCard.customerId.email,
        customerName:        jobCard.customerId.name,
        vehicleNumber:       jobCard.vehicleId?.registrationNumber || 'N/A',
        vehicleMake:         jobCard.vehicleId?.make  || 'Your',
        vehicleModel:        jobCard.vehicleId?.model || 'Vehicle',
        jobCardId:           jobCard._id.toString(),
        currentStage:        data.stage,
        percentage:          milestoneDef.percentage,
        notes:               data.notes || undefined,
        estimatedCompletion: etaString,
        updatedBy:           req.user?.name || req.user?.email || undefined,
      }).catch((err) => console.error(`[Email] Status update email failed (${data.stage}):`, err.message));
    }

    if (data.stage !== 'Ready for Pickup' && jobCard.customerId?.phone) {
      sendSMS(
        jobCard.customerId.phone,
        `Repair Update: Your ${jobCard.vehicleId?.registrationNumber || 'vehicle'} repair stage is now "${data.stage}". - Priyadharshana Auto Care`
      );
    }

    // ── Also send dedicated pickup email and SMS when vehicle is ready ──
    if (data.stage === 'Ready for Pickup') {
      if (jobCard.customerId?.email) {
        sendReadyForPickupEmail({
          to: jobCard.customerId.email,
          customerName: jobCard.customerId.name,
          vehicleMake: jobCard.vehicleId?.make || 'Your vehicle',
          vehicleModel: jobCard.vehicleId?.model || '',
          registrationNumber: jobCard.vehicleId?.registrationNumber || '',
        }).catch((err) => console.error('[Email] Pickup email error:', err.message));
      }
      if (jobCard.customerId?.phone) {
        sendSMS(
          jobCard.customerId.phone,
          `Dear ${jobCard.customerId.name}, your vehicle (${jobCard.vehicleId?.registrationNumber || 'vehicle'}) is ready for pickup. Thank you for choosing Priyadharshana Auto Care.`
        );
      }
    }

    // Repopulate for response
    await jobCard.populate('milestoneHistory.updatedBy', 'name role');

    res.json({
      success: true,
      message: `Milestone updated to "${data.stage}"`,
      data: jobCard,
    });
  } catch (err) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    }
    next(err);
  }
};

// ─── PATCH /api/v1/jobcards/:id/assign ──────────────────────────────────────
const assignSchema = z.object({
  mechanicId: z.string().min(1, 'Mechanic ID is required'),
});

export const assignMechanic = async (req, res, next) => {
  try {
    const { mechanicId } = assignSchema.parse(req.body);

    const jobCard = await JobCard.findById(req.params.id);
    if (!jobCard) {
      res.status(404);
      throw new Error('Job card not found');
    }

    jobCard.mechanicId = mechanicId;
    await jobCard.save();

    // Sync back to appointment if it exists
    if (jobCard.appointmentId) {
      await Appointment.findByIdAndUpdate(jobCard.appointmentId, { assignedTo: mechanicId });
    }

    await jobCard.populate('mechanicId', 'name role specializations phone');
    await jobCard.populate('vehicleId', 'make model registrationNumber');

    // Send In-App Notification and SMS to the newly assigned Mechanic
    if (jobCard.mechanicId) {
      const mechanic = jobCard.mechanicId;
      const vehicle = jobCard.vehicleId;
      const regNo = vehicle ? vehicle.registrationNumber : 'a vehicle';
      const makeModel = vehicle ? `${vehicle.make} ${vehicle.model}` : '';
      const msg = `Job card for ${makeModel} (${regNo}) has been reassigned to you.`;
      const smsMsg = `Hi ${mechanic.name.split(' ')[0]}, job card for ${makeModel} (${regNo}) has been reassigned to you. Please check your dashboard.`;
      
      try {
        if (mechanic.phone) {
          await sendSMS(mechanic.phone, smsMsg);
        }

        const Notification = (await import('../models/Notification.js')).default;
        await Notification.create({
          userId: mechanic._id,
          title: 'Job Reassigned',
          message: msg,
          type: 'job_card'
        });
        
        if (req.io) {
          req.io.to(mechanic._id.toString()).emit('notification:new');
        }
      } catch (err) {
        console.error('Failed to notify on reassignment:', err);
      }
    }

    res.json({ success: true, message: 'Mechanic assigned', data: jobCard });
  } catch (err) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    }
    next(err);
  }
};

// ─── GET /api/v1/jobcards/my — Customer shortcut ────────────────────────────
export const getMyJobCards = async (req, res, next) => {
  try {
    // req.user._id is directly the Customer document _id
    // (protect middleware: Customer.findById(decoded.id) → attaches role='customer')
    const jobCards = await JobCard.find({ customerId: req.user._id })
      .populate('vehicleId', 'make model year registrationNumber color')
      .populate('appointmentId', 'date timeSlot services')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: jobCards });
  } catch (err) {
    next(err);
  }
};

// ─── PATCH /api/v1/jobcards/:id/parts-request ───────────────────────────────
const partsRequestSchema = z.object({
  parts: z.array(z.object({
    inventoryItemId: z.string().optional(),
    name: z.string().min(1),
    quantity: z.number().int().min(1),
    unitPrice: z.number().min(0),
  })).min(1, 'At least one part is required'),
  approvalMethod: z.string().min(1).default('email_link'),
});

export const partsRequest = async (req, res, next) => {
  try {
    const data = partsRequestSchema.parse(req.body);

    const jobCard = await JobCard.findById(req.params.id)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'make model registrationNumber');

    if (!jobCard) { res.status(404); throw new Error('Job card not found'); }

    // Guard: only assigned mechanic or owner
    if (
      req.user.role === 'employee' &&
      jobCard.mechanicId.toString() !== req.user._id.toString()
    ) { res.status(403); throw new Error('You are not assigned to this job card'); }

    if (jobCard.partsApproval.status === 'pending') {
      res.status(400); throw new Error('A parts approval is already pending for this job card');
    }

    const totalCost = data.parts.reduce((sum, p) => sum + p.unitPrice * p.quantity, 0);
    const approvalToken = generateApprovalToken(jobCard._id.toString());

    jobCard.partsApproval = {
      status: 'pending',
      parts: data.parts,
      requestedAt: new Date(),
      respondedAt: undefined,
      approvalToken,
      approvalMethod: data.approvalMethod,
    };

    // Auto-advance milestone to "Awaiting Parts Approval"
    const awaitingMilestone = MILESTONES.find((m) => m.stage === 'Awaiting Parts Approval');
    jobCard.currentMilestone = {
      stage: awaitingMilestone.stage,
      percentage: awaitingMilestone.percentage,
      updatedAt: new Date(),
    };
    jobCard.milestoneHistory.push({
      stage: awaitingMilestone.stage,
      percentage: awaitingMilestone.percentage,
      updatedBy: req.user._id,
      timestamp: new Date(),
      notes: `Parts approval requested — ${data.parts.length} item(s) · LKR ${totalCost.toLocaleString()}`,
    });

    await jobCard.save();

    // Socket.io — notify job card room and owner dashboard
    if (req.io) {
      req.io.to(`jobcard:${jobCard._id}`).emit('parts:approval-requested', {
        jobCardId: jobCard._id, parts: data.parts, totalCost,
      });
      req.io.to('owner-dashboard').emit('parts:approval-requested', {
        jobCardId: jobCard._id, customerName: jobCard.customerId?.name, parts: data.parts, totalCost,
      });
      req.io.to('owner-dashboard').emit('milestone:updated', {
        jobCardId: jobCard._id, stage: awaitingMilestone.stage, percentage: awaitingMilestone.percentage,
      });
    }

    // Send branded approval email
    if (jobCard.customerId?.email) {
      sendPartsApprovalEmail({
        to: jobCard.customerId.email,
        customerName: jobCard.customerId.name,
        jobCardId: jobCard._id,
        parts: data.parts,
        totalCost,
        approvalToken,
      }).catch((err) => console.error('Parts email error:', err.message));
    }

    if (jobCard.customerId?.phone) {
      sendSMS(
        jobCard.customerId.phone,
        `Action Required: Priyadharshana Auto Care has requested parts approval for your ${jobCard.vehicleId?.registrationNumber || 'vehicle'}. Total: LKR ${totalCost.toLocaleString()}. Please check your email to approve.`
      );
    }

    res.json({
      success: true,
      message: 'Parts approval request sent to customer',
      data: { jobCardId: jobCard._id, totalCost, partsCount: data.parts.length },
    });
  } catch (err) {
    if (err.name === 'ZodError') {
      return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    }
    next(err);
  }
};

// ─── DELETE /api/v1/jobcards/:id/parts-request ─────────────────────────────
// Allows mechanic or owner to cancel a pending parts approval request
export const cancelPartsRequest = async (req, res, next) => {
  try {
    const jobCard = await JobCard.findById(req.params.id);
    if (!jobCard) { res.status(404); throw new Error('Job card not found'); }

    // Guard: only assigned mechanic or owner
    if (
      req.user.role === 'employee' &&
      jobCard.mechanicId?.toString() !== req.user._id.toString()
    ) { res.status(403); throw new Error('You are not assigned to this job card'); }

    if (jobCard.partsApproval.status !== 'pending') {
      res.status(400); throw new Error('No pending parts approval to cancel');
    }

    // Reset approval — go back to "Under Diagnosis" so mechanic can re-send
    const diagnosisMilestone = MILESTONES.find((m) => m.stage === 'Under Diagnosis');
    jobCard.partsApproval = { status: 'not_required', parts: [], approvalToken: null };
    jobCard.currentMilestone = {
      stage: diagnosisMilestone.stage,
      percentage: diagnosisMilestone.percentage,
      updatedAt: new Date(),
    };
    jobCard.milestoneHistory.push({
      stage: diagnosisMilestone.stage,
      percentage: diagnosisMilestone.percentage,
      updatedBy: req.user._id,
      timestamp: new Date(),
      notes: 'Parts approval request cancelled — returned to Under Diagnosis',
    });

    await jobCard.save();

    if (req.io) {
      req.io.to(`jobcard:${jobCard._id}`).emit('parts:request-cancelled', { jobCardId: jobCard._id });
      req.io.to('owner-dashboard').emit('milestone:updated', {
        jobCardId: jobCard._id, stage: diagnosisMilestone.stage, percentage: diagnosisMilestone.percentage,
      });
    }

    res.json({ success: true, message: 'Parts approval request cancelled' });
  } catch (err) { next(err); }
};


// Public — no protect middleware
export const previewPartsApprovalViaToken = async (req, res, next) => {
  try {
    const { token } = req.params;
    let decoded;
    try { decoded = verifyToken(token); }
    catch { res.status(400); throw new Error('This approval link has expired or is invalid'); }

    if (decoded.action !== 'parts-approval') {
      res.status(400); throw new Error('Invalid approval token');
    }

    const jobCard = await JobCard.findById(decoded.jobCardId)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'make model registrationNumber');

    if (!jobCard) { res.status(404); throw new Error('Job card not found'); }

    res.json({
      success: true,
      data: {
        jobCardId: jobCard._id,
        status: jobCard.partsApproval.status,
        parts: jobCard.partsApproval.parts,
        vehicle: `${jobCard.vehicleId?.make} ${jobCard.vehicleId?.model}`,
        registrationNumber: jobCard.vehicleId?.registrationNumber,
        customerName: jobCard.customerId?.name,
        requestedAt: jobCard.partsApproval.requestedAt
      }
    });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/jobcards/approve-parts/:token?decision=approved|rejected ───
// Public — no protect middleware
export const approvePartsViaToken = async (req, res, next) => {
  try {
    const { token } = req.params;
    const { decision } = req.query;

    if (!['approved', 'rejected'].includes(decision)) {
      res.status(400); throw new Error('Invalid decision. Must be "approved" or "rejected"');
    }

    // Verify JWT
    let decoded;
    try { decoded = verifyToken(token); }
    catch { res.status(400); throw new Error('This approval link has expired or is invalid'); }

    if (decoded.action !== 'parts-approval') {
      res.status(400); throw new Error('Invalid approval token');
    }

    const jobCard = await JobCard.findById(decoded.jobCardId)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'make model registrationNumber');

    if (!jobCard) { res.status(404); throw new Error('Job card not found'); }

    if (jobCard.partsApproval.status !== 'pending') {
      return res.json({
        success: false,
        alreadyResolved: true,
        message: `This request has already been ${jobCard.partsApproval.status}`,
        currentStatus: jobCard.partsApproval.status,
      });
    }

    jobCard.partsApproval.status = decision;
    jobCard.partsApproval.respondedAt = new Date();
    jobCard.partsApproval.approvalToken = null;

    // On approval: deduct inventory + advance to Active Repair
    if (decision === 'approved') {
      const activeRepair = MILESTONES.find((m) => m.stage === 'Active Repair');
      jobCard.currentMilestone = {
        stage: activeRepair.stage, percentage: activeRepair.percentage, updatedAt: new Date(),
      };
      jobCard.milestoneHistory.push({
        stage: activeRepair.stage, percentage: activeRepair.percentage,
        updatedBy: jobCard.mechanicId, timestamp: new Date(),
        notes: 'Parts approved by customer — repair commenced',
      });

      // Deduct inventory items that were linked
      const deductions = jobCard.partsApproval.parts
        .filter((p) => p.inventoryItemId)
        .map(async (part) => {
          const item = await Inventory.findById(part.inventoryItemId);
          if (!item) return;
          const qty = Math.min(part.quantity, item.currentStock);
          if (qty <= 0) return;
          item.currentStock -= qty;
          await item.save();
          await InventoryLog.create({
            inventoryItemId: item._id, type: 'out', quantity: qty,
            jobCardId: jobCard._id, performedBy: jobCard.mechanicId,
            reason: 'Parts approval',
          });
          if (req.io) await checkAndEmitLowStock(item, req.io);
        });

      await Promise.allSettled(deductions);
    }

    await jobCard.save();

    // Socket.io events
    if (req.io) {
      const payload = { jobCardId: jobCard._id, status: decision, respondedAt: jobCard.partsApproval.respondedAt };
      req.io.to(`jobcard:${jobCard._id}`).emit('parts:approval-responded', payload);
      req.io.to('owner-dashboard').emit('parts:approval-responded', { ...payload, customerName: jobCard.customerId?.name });
      if (decision === 'approved') {
        req.io.to('owner-dashboard').emit('milestone:updated', { jobCardId: jobCard._id, stage: 'Active Repair', percentage: 70 });
      }
    }

    res.json({
      success: true,
      decision,
      message: decision === 'approved'
        ? 'Parts approved! Repair will now commence.'
        : 'Parts request rejected. The workshop has been notified.',
      jobCard: {
        id: jobCard._id,
        vehicle: `${jobCard.vehicleId?.make} ${jobCard.vehicleId?.model}`,
        registrationNumber: jobCard.vehicleId?.registrationNumber,
        customerName: jobCard.customerId?.name,
        currentStage: jobCard.currentMilestone.stage,
      },
    });
  } catch (err) { next(err); }
};

// ─── PATCH /api/v1/jobcards/:id/approve-parts (Authenticated) ──────────────
export const approvePartsInApp = async (req, res, next) => {
  try {
    const { decision } = req.body;

    if (!['approved', 'rejected'].includes(decision)) {
      res.status(400); throw new Error('Invalid decision. Must be "approved" or "rejected"');
    }

    const jobCard = await JobCard.findById(req.params.id)
      .populate('customerId', 'name email phone')
      .populate('vehicleId', 'make model registrationNumber');

    if (!jobCard) { res.status(404); throw new Error('Job card not found'); }

    // Only the customer who owns the job card can approve it (owners bypass this check)
    if (req.user.role === 'customer' && jobCard.customerId._id.toString() !== req.user._id.toString()) {
      res.status(403); throw new Error('Access denied');
    }

    if (jobCard.partsApproval.status !== 'pending') {
      return res.json({
        success: false,
        alreadyResolved: true,
        message: `This request has already been ${jobCard.partsApproval.status}`,
        currentStatus: jobCard.partsApproval.status,
      });
    }

    jobCard.partsApproval.status = decision;
    jobCard.partsApproval.respondedAt = new Date();
    jobCard.partsApproval.approvalToken = null; // Consume token so email link also expires

    // On approval: deduct inventory + advance to Active Repair
    if (decision === 'approved') {
      const activeRepair = MILESTONES.find((m) => m.stage === 'Active Repair');
      jobCard.currentMilestone = {
        stage: activeRepair.stage, percentage: activeRepair.percentage, updatedAt: new Date(),
      };
      jobCard.milestoneHistory.push({
        stage: activeRepair.stage, percentage: activeRepair.percentage,
        updatedBy: jobCard.mechanicId, timestamp: new Date(),
        notes: 'Parts approved by customer (in-app) — repair commenced',
      });

      // Deduct inventory items that were linked
      const deductions = jobCard.partsApproval.parts
        .filter((p) => p.inventoryItemId)
        .map(async (part) => {
          const item = await Inventory.findById(part.inventoryItemId);
          if (!item) return;
          const qty = Math.min(part.quantity, item.currentStock);
          if (qty <= 0) return;
          item.currentStock -= qty;
          await item.save();
          await InventoryLog.create({
            inventoryItemId: item._id, type: 'out', quantity: qty,
            jobCardId: jobCard._id, performedBy: jobCard.mechanicId,
            reason: 'Parts approval',
          });
          if (req.io) await checkAndEmitLowStock(item, req.io);
        });

      await Promise.allSettled(deductions);
    }

    await jobCard.save();

    // Socket.io events
    if (req.io) {
      const payload = { jobCardId: jobCard._id, status: decision, respondedAt: jobCard.partsApproval.respondedAt };
      req.io.to(`jobcard:${jobCard._id}`).emit('parts:approval-responded', payload);
      req.io.to('owner-dashboard').emit('parts:approval-responded', { ...payload, customerName: jobCard.customerId?.name });
      if (decision === 'approved') {
        req.io.to('owner-dashboard').emit('milestone:updated', { jobCardId: jobCard._id, stage: 'Active Repair', percentage: 70 });
      }
    }

    res.json({
      success: true,
      decision,
      message: decision === 'approved'
        ? 'Parts approved! Repair will now commence.'
        : 'Parts request rejected. The workshop has been notified.',
    });
  } catch (err) { next(err); }
};

// ─── ALGORITHMIC FEATURE: Helper to calculate weighted progress ────────────
const calculateAlgorithmicProgress = (tasks) => {
  if (!tasks || tasks.length === 0) return 0;
  
  const criticalTasks = tasks.filter(t => t.isCritical);
  const nonCriticalTasks = tasks.filter(t => !t.isCritical);
  
  const critTotal = criticalTasks.length;
  const nonTotal = nonCriticalTasks.length;
  
  const critDone = criticalTasks.filter(t => t.status === 'completed').length;
  const nonDone = nonCriticalTasks.filter(t => t.status === 'completed').length;
  
  let progress = 0;
  
  if (critTotal > 0 && nonTotal > 0) {
    progress = (0.7 * (critDone / critTotal)) + (0.3 * (nonDone / nonTotal));
  } else if (critTotal > 0) {
    progress = critDone / critTotal; // 100% weight if only critical
  } else if (nonTotal > 0) {
    progress = nonDone / nonTotal; // 100% weight if only non-critical
  }
  
  return Math.round(progress * 100);
};

// ─── POST /api/v1/jobcards/:id/tasks ───────────────────────────────────────
const addTaskSchema = z.object({
  tasks: z.array(z.object({
    name: z.string().min(1, 'Task name is required'),
    isCritical: z.boolean().default(false),
    estimatedTimeHours: z.number().min(0).optional().default(0)
  })).min(1, 'At least one task is required')
});

export const addTasks = async (req, res, next) => {
  try {
    const data = addTaskSchema.parse(req.body);
    const jobCard = await JobCard.findById(req.params.id);
    
    if (!jobCard) {
      res.status(404);
      throw new Error('Job card not found');
    }
    
    // Employee assigned check
    if (req.user.role === 'employee' && jobCard.mechanicId?.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('You are not assigned to this job card');
    }

    jobCard.tasks.push(...data.tasks);
    
    // Recalculate progress just in case adding tasks drops the %
    jobCard.overallProgress = calculateAlgorithmicProgress(jobCard.tasks);
    
    await jobCard.save();
    
    res.json({ success: true, message: 'Tasks added successfully', data: jobCard });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, errors: err.errors });
    next(err);
  }
};

// ─── PATCH /api/v1/jobcards/:id/tasks/:taskId ──────────────────────────────
const updateTaskSchema = z.object({
  status: z.string().min(1),
  holdReason: z.string().optional()
});

export const updateTaskStatus = async (req, res, next) => {
  try {
    const data = updateTaskSchema.parse(req.body);
    const { id, taskId } = req.params;
    
    const jobCard = await JobCard.findById(id).populate('customerId', 'name email').populate('vehicleId', 'make model registrationNumber');
    
    if (!jobCard) {
      res.status(404);
      throw new Error('Job card not found');
    }
    
    if (req.user.role === 'employee' && jobCard.mechanicId?.toString() !== req.user._id.toString()) {
      res.status(403);
      throw new Error('You are not assigned to this job card');
    }

    const task = jobCard.tasks.id(taskId);
    if (!task) {
      res.status(404);
      throw new Error('Task not found');
    }

    task.status = data.status;
    if (data.status === 'on_hold') {
      task.holdReason = data.holdReason || 'Awaiting further instructions or parts';
    } else {
      task.holdReason = undefined;
    }
    task.updatedAt = new Date();

    // 1. Hold Detection
    const isAnyHold = jobCard.tasks.some(t => t.status === 'on_hold');
    jobCard.isHold = isAnyHold;

    // 2. Calculate Weighted Progress (Algorithm)
    jobCard.overallProgress = calculateAlgorithmicProgress(jobCard.tasks);

    // 3. Update legacy milestone sync
    if (jobCard.overallProgress === 100) {
      const pickupMilestone = MILESTONES.find(m => m.stage === 'Ready for Pickup');
      
      // Prevent duplicate SMS/Emails if it was already at 100%
      const isNewCompletion = jobCard.currentMilestone.stage !== 'Ready for Pickup';
      
      jobCard.currentMilestone = { stage: pickupMilestone.stage, percentage: pickupMilestone.percentage, updatedAt: new Date() };
      jobCard.actualCompletionDate = new Date();
      
      if (isNewCompletion && jobCard.customerId?.phone) {
        sendSMS(
          jobCard.customerId.phone,
          `Dear ${jobCard.customerId.name}, your vehicle (${jobCard.vehicleId?.registrationNumber || 'vehicle'}) is ready for pickup. Total progress: 100%. Thank you for choosing Priyadharshana Auto Care.`
        );
      }
    } else if (jobCard.overallProgress > 0 && jobCard.currentMilestone.stage === 'Checked-in') {
      const activeMilestone = MILESTONES.find(m => m.stage === 'Active Repair');
      jobCard.currentMilestone = { stage: activeMilestone.stage, percentage: activeMilestone.percentage, updatedAt: new Date() };
    }

    await jobCard.save();

    // 4. Smart Notifications & Dashboard Sockets
    if (req.io) {
      req.io.to(`jobcard:${jobCard._id}`).emit('progress:updated', {
        jobCardId: jobCard._id,
        overallProgress: jobCard.overallProgress,
        isHold: jobCard.isHold,
        tasks: jobCard.tasks
      });
      
      req.io.to('owner-dashboard').emit('progress:updated', {
        jobCardId: jobCard._id,
        overallProgress: jobCard.overallProgress,
        isHold: jobCard.isHold
      });

      if (isAnyHold) {
        const notif = await Notification.create({
          customerId: jobCard.customerId?._id || jobCard.customerId,
          title: 'Repair On Hold',
          message: `⚠️ Notice: A task (${task.name}) is on hold. Reason: ${task.holdReason}`,
          type: 'job_card'
        });
        req.io.to(`customer:${notif.customerId}`).emit('notification:new', notif);
      }
      
      if (jobCard.overallProgress === 100) {
        const notif = await Notification.create({
          customerId: jobCard.customerId?._id || jobCard.customerId,
          title: 'Repair Completed',
          message: `✅ Good news! Your vehicle is ready for pickup.`,
          type: 'job_card'
        });
        req.io.to(`customer:${notif.customerId}`).emit('notification:new', notif);
        
        if (jobCard.customerId?.email) {
          sendReadyForPickupEmail({
            to: jobCard.customerId.email,
            customerName: jobCard.customerId.name,
            vehicleMake: jobCard.vehicleId?.make || 'Your vehicle',
            vehicleModel: jobCard.vehicleId?.model || '',
            registrationNumber: jobCard.vehicleId?.registrationNumber || '',
          }).catch((err) => console.error('[Email] Pickup email error:', err.message));
        }
      }
    }

    res.json({ success: true, message: 'Task updated', data: jobCard });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, errors: err.errors });
    next(err);
  }
};
