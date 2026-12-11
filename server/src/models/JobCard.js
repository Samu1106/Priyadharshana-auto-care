import mongoose from 'mongoose';

// Predefined milestone stages with fixed percentages
export const MILESTONES = [
  { stage: 'Checked-in', percentage: 10 },
  { stage: 'Under Diagnosis', percentage: 30 },
  { stage: 'Awaiting Parts Approval', percentage: 50 },
  { stage: 'Active Repair', percentage: 70 },
  { stage: 'Testing & Quality Check', percentage: 90 },
  { stage: 'Ready for Pickup', percentage: 95 },
  { stage: 'Completed', percentage: 100 },
];

const milestoneHistorySchema = new mongoose.Schema({
  stage: { type: String, required: true },
  percentage: { type: Number, required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  timestamp: { type: Date, default: Date.now },
  notes: { type: String, trim: true },
});

const partsItemSchema = new mongoose.Schema({
  inventoryItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory' },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true },
});

const jobCardSchema = new mongoose.Schema(
  {
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    mechanicId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    
    vehicleDetails: {
      makeModel: { type: String },
      registration: { type: String }
    },
    requestedServices: [{ type: String }],

    currentStage: {
      type: String,
      default: 'Received',
    },
    requestedParts: [{
      name: { type: String, required: true },
      qty: { type: Number, required: true },
      status: { type: String, default: 'Pending' }
    }],
    tasks: [{
      name: { type: String, required: true },
      isCritical: { type: Boolean, default: false },
      estimatedTimeHours: { type: Number, default: 0 },
      status: { type: String, default: 'pending' },
      holdReason: { type: String, trim: true },
      updatedAt: { type: Date, default: Date.now }
    }],
    overallProgress: { type: Number, default: 0 },
    isHold: { type: Boolean, default: false },
    currentMilestone: {
      stage: { type: String, default: 'Checked-in' },
      percentage: { type: Number, default: 10 },
      updatedAt: { type: Date, default: Date.now },
    },

    milestoneHistory: [milestoneHistorySchema],

    partsApproval: {
      status: {
        type: String,
        default: 'not_required',
      },
      parts: [partsItemSchema],
      requestedAt: { type: Date },
      respondedAt: { type: Date },
      approvalToken: { type: String, default: null }, // signed JWT (48h exp)
      approvalMethod: { type: String },
    },

    estimatedCompletionDate: { type: Date },
    actualCompletionDate: { type: Date },
    internalNotes: { type: String, trim: true },
  },
  { timestamps: true }
);

jobCardSchema.index({ customerId: 1, 'currentMilestone.stage': 1 });

const JobCard = mongoose.model('JobCard', jobCardSchema);
export default JobCard;
