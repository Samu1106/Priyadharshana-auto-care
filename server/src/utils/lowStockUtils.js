import Inventory from '../models/Inventory.js';

/**
 * Checks if an inventory item is at or below minimum stock
 * and emits a Socket.io low-stock event to the owner dashboard.
 * @param {Document} item - The Mongoose Inventory document (already saved)
 * @param {Server} io - The Socket.io server instance (attached to req.io via middleware)
 */
export const checkAndEmitLowStock = async (item, io) => {
  if (!io) return;

  // Reload from DB to get fresh virtual
  const freshItem = await Inventory.findById(item._id);
  if (freshItem && freshItem.isLowStock) {
    io.emitLowStock({
      itemId: freshItem._id,
      partName: freshItem.partName,
      partNumber: freshItem.partNumber,
      category: freshItem.category,
      currentStock: freshItem.currentStock,
      minimumStock: freshItem.minimumStock,
    });
  }
};

/**
 * Scans all inventory items for low stock on server startup.
 * Returns count of low-stock items.
 */
export const getLowStockCount = async () => {
  const items = await Inventory.find({ isActive: true });
  return items.filter(i => i.isLowStock).length;
};

/**
 * Deducts inventory for multiple parts (used after parts approval).
 * Returns an array of log entries created.
 */
export const deductPartsFromInventory = async (parts, jobCardId, performedBy, io) => {
  const InventoryLog = (await import('../models/InventoryLog.js')).default;
  const logs = [];

  for (const part of parts) {
    const item = await Inventory.findById(part.inventoryItemId);
    if (!item) continue;

    // Deduct (clamp at 0)
    item.currentStock = Math.max(0, item.currentStock - part.quantity);
    await item.save();

    const log = await InventoryLog.create({
      inventoryItemId: item._id,
      type: 'out',
      quantity: part.quantity,
      jobCardId,
      performedBy,
      reason: 'Parts approval',
    });
    logs.push(log);

    await checkAndEmitLowStock(item, io);
  }

  return logs;
};
