import { z } from 'zod';
import Customer from '../models/Customer.js';
import Vehicle from '../models/Vehicle.js';
import { generateTokenAndSetCookie } from '../utils/tokenUtils.js';

const createCustomerSchema = z.object({
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal('')),
  password: z.string().min(8),
  phone: z.string().min(9),
  address: z.object({
    street: z.string().optional(),
    city: z.string().optional(),
    postalCode: z.string().optional(),
  }).optional(),
});

const updateCustomerSchema = z.object({
  name: z.string().min(2).optional(),
  phone: z.string().optional(),
  address: z.object({
    street: z.string().optional(),
    city: z.string().optional(),
    postalCode: z.string().optional(),
  }).optional(),
  isActive: z.boolean().optional(),
});

// ─── GET /api/v1/customers ────────────────────────────────────────────────
export const getAllCustomers = async (req, res, next) => {
  try {
    const { search, page = 1, limit = 20 } = req.query;
    const filter = { isActive: true };
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }
    const skip = (Number(page) - 1) * Number(limit);
    const [customers, total] = await Promise.all([
      Customer.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      Customer.countDocuments(filter),
    ]);
    res.json({ success: true, data: customers, pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / limit) } });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/customers/:id ────────────────────────────────────────────
export const getCustomerById = async (req, res, next) => {
  try {
    // Customers can only view their own profile
    const id = req.user.role === 'customer' ? req.user._id : req.params.id;
    const customer = await Customer.findById(id).select('-passwordHash').populate('vehicles');
    if (!customer) { res.status(404); throw new Error('Customer not found'); }
    res.json({ success: true, data: customer });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete customer
// @route   DELETE /api/customers/:id
// @access  Private/Owner
export const deleteCustomer = async (req, res, next) => {
  try {
    const { default: Customer } = await import('../models/Customer.js');
    const { default: Vehicle } = await import('../models/Vehicle.js');
    
    const customer = await Customer.findById(req.params.id);
    if (!customer) {
      res.status(404);
      throw new Error('Customer not found');
    }

    // Optional: Delete associated vehicles
    await Vehicle.deleteMany({ customerId: customer._id });

    await Customer.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Customer removed successfully' });
  } catch (error) {
    next(error);
  }
};

// ─── POST /api/v1/customers — Staff creates walk-in ──────────────────────
export const createCustomerByStaff = async (req, res, next) => {
  try {
    const data = createCustomerSchema.parse(req.body);

    if (data.email === '') data.email = undefined;

    const exists = await Customer.findOne({ 
      $or: [
        ...(data.email ? [{ email: data.email }] : []),
        { phone: data.phone }
      ]
    });
    
    if (exists) { 
      res.status(400); 
      throw new Error(exists.phone === data.phone ? 'Phone number already in use' : 'Email already in use'); 
    }

    const customer = await Customer.create({
      ...data, passwordHash: data.password, registrationSource: 'staff',
    });
    res.status(201).json({
      success: true, message: 'Customer account created',
      data: { _id: customer._id, name: customer.name, phone: customer.phone },
    });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── PATCH /api/v1/customers/:id ─────────────────────────────────────────
export const updateCustomer = async (req, res, next) => {
  try {
    const data = updateCustomerSchema.parse(req.body);
    const id = req.user.role === 'customer' ? req.user._id : req.params.id;
    const customer = await Customer.findById(id);
    if (!customer) { res.status(404); throw new Error('Customer not found'); }
    Object.assign(customer, data);
    await customer.save();
    const updated = customer.toObject(); delete updated.passwordHash;
    res.json({ success: true, message: 'Customer updated', data: updated });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── GET /api/v1/customers/:id/vehicles ──────────────────────────────────
export const getCustomerVehicles = async (req, res, next) => {
  try {
    const id = req.user.role === 'customer' ? req.user._id : req.params.id;
    const vehicles = await Vehicle.find({ customerId: id });
    res.json({ success: true, data: vehicles });
  } catch (err) { next(err); }
};
