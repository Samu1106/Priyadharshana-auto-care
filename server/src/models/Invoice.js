import mongoose from 'mongoose';

const lineItemSchema = new mongoose.Schema({
  description: { type: String, required: true },
  type: { type: String, enum: ['part', 'labor', 'other'], required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true },
});

const paymentEntrySchema = new mongoose.Schema({
  amount: { type: Number, required: true },
  method: { type: String, required: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  paidAt: { type: Date, default: Date.now },
  notes: { type: String }, // optional reference / note
});

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true }, // e.g. INV-2026-0001
    jobCardId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobCard', required: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    lineItems: [lineItemSchema],
    labourCharge: { type: Number, default: 0 },
    additionalFees: { type: Number, default: 0 },
    partsTotal: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    subtotal: { type: Number, required: true },
    taxRate: { type: Number, default: 0 }, // percentage e.g. 8 for 8%
    taxAmount: { type: Number, default: 0 },
    totalAmount: { type: Number, required: true },
    paymentMethod: { type: String, enum: ['CASH', 'ONLINE'] },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PARTIAL', 'PAID'],
      default: 'UNPAID',
    },
    paidAmount: { type: Number, default: 0 },
    balanceDue: { type: Number },
    payments: [paymentEntrySchema], // partial payment history
    payherePaymentId: { type: String },
    paidAt: { type: Date },
    issuedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Auto-calculate balanceDue before save
invoiceSchema.pre('save', function (next) {
  this.balanceDue = this.totalAmount - this.paidAmount;
  if (this.paidAmount >= this.totalAmount) {
    this.paymentStatus = 'PAID';
  } else if (this.paidAmount > 0) {
    this.paymentStatus = 'PARTIAL';
  } else {
    this.paymentStatus = 'UNPAID';
  }
  next();
});

invoiceSchema.index({ customerId: 1, paymentStatus: 1 });

const Invoice = mongoose.model('Invoice', invoiceSchema);
export default Invoice;
