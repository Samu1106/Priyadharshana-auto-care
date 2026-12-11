import { z } from 'zod';
import Inventory from '../models/Inventory.js';
import InventoryLog from '../models/InventoryLog.js';
import { checkAndEmitLowStock } from '../utils/lowStockUtils.js';

const inventorySchema = z.object({
  partName: z.string().min(1),
  brand: z.string().optional(),
  partNumber: z.string().optional(),
  category: z.string().min(1),
  currentStock: z.number().min(0),
  minimumStock: z.number().min(0),
  unitPrice: z.number().min(0),
  sellingPrice: z.number().min(0),
  
  // supplier: z.object({ name: z.string().optional(), contact: z.string().optional() }).optional(),
});

const adjustmentSchema = z.object({
  inventoryItemId: z.string(),
  type: z.string().min(1),
  quantity: z.number().int().min(1),
  reason: z.string().min(1),
  jobCardId: z.string().optional().nullable(),
});

// ─── GET /api/v1/inventory ────────────────────────────────────────────────
export const getAllInventory = async (req, res, next) => {
  try {
    const { category, lowStock, search, page = 1, limit = 50 } = req.query;
    const filter = { isActive: true };
    if (category) filter.category = category;
    if (search) filter.partName = { $regex: search, $options: 'i' };
    const skip = (Number(page) - 1) * Number(limit);

    let items = await Inventory.find(filter).sort({ partName: 1 }).skip(skip).limit(Number(limit));

    // Filter low stock after fetch (uses virtual)
    if (lowStock === 'true') items = items.filter(i => i.isLowStock);

    const total = await Inventory.countDocuments(filter);
    res.json({ success: true, data: items, pagination: { total, page: Number(page), limit: Number(limit) } });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/inventory/:id ────────────────────────────────────────────
export const getInventoryItem = async (req, res, next) => {
  try {
    const item = await Inventory.findById(req.params.id);
    if (!item) { res.status(404); throw new Error('Inventory item not found'); }
    res.json({ success: true, data: item });
  } catch (err) { next(err); }
};

// ─── POST /api/v1/inventory ───────────────────────────────────────────────
export const createInventoryItem = async (req, res, next) => {
  try {
    const data = inventorySchema.parse(req.body);
    const item = await Inventory.create(data);
    res.status(201).json({ success: true, message: 'Inventory item created', data: item });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── PATCH /api/v1/inventory/:id ─────────────────────────────────────────
export const updateInventoryItem = async (req, res, next) => {
  try {
    const data = inventorySchema.partial().parse(req.body);
    const item = await Inventory.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true });
    if (!item) { res.status(404); throw new Error('Inventory item not found'); }
    res.json({ success: true, message: 'Item updated', data: item });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── DELETE /api/v1/inventory/:id — Soft delete ──────────────────────────
export const deleteInventoryItem = async (req, res, next) => {
  try {
    const item = await Inventory.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!item) { res.status(404); throw new Error('Inventory item not found'); }
    res.json({ success: true, message: 'Item deactivated' });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/inventory/logs ──────────────────────────────────────────
export const getInventoryLogs = async (req, res, next) => {
  try {
    const { itemId, type, page = 1, limit = 30 } = req.query;
    const filter = {};
    if (itemId) filter.inventoryItemId = itemId;
    if (type) filter.type = type;
    const skip = (Number(page) - 1) * Number(limit);
    const [logs, total] = await Promise.all([
      InventoryLog.find(filter)
        .populate('inventoryItemId', 'partName partNumber')
        .populate('performedBy', 'name role')
        .populate('jobCardId', 'currentMilestone')
        .sort({ timestamp: -1 })
        .skip(skip).limit(Number(limit)),
      InventoryLog.countDocuments(filter),
    ]);
    res.json({ success: true, data: logs, pagination: { total, page: Number(page), limit: Number(limit) } });
  } catch (err) { next(err); }
};

// ─── POST /api/v1/inventory/logs — Record stock adjustment ───────────────
export const recordStockAdjustment = async (req, res, next) => {
  try {
    const data = adjustmentSchema.parse(req.body);
    const item = await Inventory.findById(data.inventoryItemId);
    if (!item) { res.status(404); throw new Error('Inventory item not found'); }

    if (data.type === 'out' && item.currentStock < data.quantity) {
      res.status(400); throw new Error(`Insufficient stock. Available: ${item.currentStock}`);
    }

    // Update stock
    item.currentStock += data.type === 'in' ? data.quantity : -data.quantity;
    await item.save();

    // Log the change
    const log = await InventoryLog.create({
      inventoryItemId: data.inventoryItemId,
      type: data.type, quantity: data.quantity,
      jobCardId: data.jobCardId || null,
      performedBy: req.user._id,
      reason: data.reason,
    });

    // Emit low-stock alert if threshold crossed
    await checkAndEmitLowStock(item, req.io);

    res.status(201).json({ success: true, message: 'Stock adjusted', data: { item, log } });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};
