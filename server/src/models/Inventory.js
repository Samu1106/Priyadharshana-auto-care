import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
  {
    partName: { type: String, required: true, trim: true },
    brand: { type: String, trim: true },
    partNumber: { type: String, trim: true },
    category: {
      type: String,
      required: true,
    },
    currentStock: { type: Number, required: true, min: 0, default: 0 },
    minimumStock: { type: Number, required: true, min: 0, default: 5 },
    unitPrice: { type: Number, required: true, min: 0 }, // cost price
    sellingPrice: { type: Number, required: true, min: 0 },
    supplier: {
      name: { type: String, trim: true },
      contact: { type: String, trim: true },
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Virtual: isLowStock
inventorySchema.virtual('isLowStock').get(function () {
  return this.currentStock <= this.minimumStock;
});

inventorySchema.set('toJSON', { virtuals: true });

const Inventory = mongoose.model('Inventory', inventorySchema);
export default Inventory;
