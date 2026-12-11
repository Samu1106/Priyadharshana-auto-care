import mongoose from 'mongoose';

const inventoryLogSchema = new mongoose.Schema({
  inventoryItemId: { type: mongoose.Schema.Types.ObjectId, ref: 'Inventory', required: true },
  type: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  jobCardId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobCard', default: null },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

  reason: {
    type: String,
    required: true,
  },
  timestamp: { type: Date, default: Date.now },
});

inventoryLogSchema.index({ inventoryItemId: 1, timestamp: -1 });

const InventoryLog = mongoose.model('InventoryLog', inventoryLogSchema);
export default InventoryLog;
