import { z } from 'zod';
import Vehicle from '../models/Vehicle.js';
import Customer from '../models/Customer.js';

const vehicleSchema = z.object({
  make: z.string().min(1),
  model: z.string().min(1),
  year: z.number().int().min(1900).max(new Date().getFullYear() + 1),
  registrationNumber: z.string().min(1),
  vin: z.string().optional().nullable(),
  color: z.string().optional(),
  mileage: z.number().min(0).optional(),
  fuelType: z.string().min(1),
  customerId: z.string().optional(), // staff can set this; customers use their own id
});

// ─── GET /api/v1/vehicles ─────────────────────────────────────────────────
export const getVehicles = async (req, res, next) => {
  try {
    const customerId = req.user.role === 'customer' ? req.user._id : req.query.customerId;
    const filter = { isActive: { $ne: false } };
    if (customerId) filter.customerId = customerId;
    const vehicles = await Vehicle.find(filter).populate('customerId', 'name email phone').sort({ createdAt: -1 });
    res.json({ success: true, data: vehicles });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/vehicles/:id ─────────────────────────────────────────────
export const getVehicleById = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id).populate('customerId', 'name email phone');
    if (!vehicle) { res.status(404); throw new Error('Vehicle not found'); }
    // Customers can only view their own vehicles
    if (req.user.role === 'customer' && vehicle.customerId._id.toString() !== req.user._id.toString()) {
      res.status(403); throw new Error('Access denied');
    }
    res.json({ success: true, data: vehicle });
  } catch (err) { next(err); }
};

// ─── POST /api/v1/vehicles ────────────────────────────────────────────────
export const addVehicle = async (req, res, next) => {
  try {
    const data = vehicleSchema.parse(req.body);
    const customerId = req.user.role === 'customer' ? req.user._id : data.customerId;
    if (!customerId) { res.status(400); throw new Error('customerId is required'); }

    const regExists = await Vehicle.findOne({ registrationNumber: data.registrationNumber.toUpperCase() });
    if (regExists) { res.status(400); throw new Error('Vehicle with this registration number already exists'); }

    const vehicle = await Vehicle.create({ ...data, customerId, registrationNumber: data.registrationNumber.toUpperCase() });

    // Add vehicle ref to customer doc
    await Customer.findByIdAndUpdate(customerId, { $addToSet: { vehicles: vehicle._id } });

    res.status(201).json({ success: true, message: 'Vehicle added', data: vehicle });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── PATCH /api/v1/vehicles/:id ──────────────────────────────────────────
export const updateVehicle = async (req, res, next) => {
  try {
    const data = vehicleSchema.partial().parse(req.body);
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) { res.status(404); throw new Error('Vehicle not found'); }
    if (req.user.role === 'customer' && vehicle.customerId.toString() !== req.user._id.toString()) {
      res.status(403); throw new Error('Access denied');
    }
    Object.assign(vehicle, data);
    await vehicle.save();
    res.json({ success: true, message: 'Vehicle updated', data: vehicle });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── DELETE /api/v1/vehicles/:id ─────────────────────────────────────────
export const deleteVehicle = async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findById(req.params.id);
    if (!vehicle) { res.status(404); throw new Error('Vehicle not found'); }
    if (req.user.role === 'customer' && vehicle.customerId.toString() !== req.user._id.toString()) {
      res.status(403); throw new Error('Access denied');
    }
    vehicle.isActive = false;
    await vehicle.save();
    // Optionally pull from customer array if you don't want it there at all:
    // await Customer.findByIdAndUpdate(vehicle.customerId, { $pull: { vehicles: vehicle._id } });
    res.json({ success: true, message: 'Vehicle removed from your garage' });
  } catch (err) { next(err); }
};
