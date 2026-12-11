import { z } from 'zod';
import User from '../models/User.js';
import Customer from '../models/Customer.js';
import { generateTokenAndSetCookie } from '../utils/tokenUtils.js';
import { sendEmail } from '../utils/sendEmail.js';
import crypto from 'crypto';

// ─── Zod Schemas ─────────────────────────────────────────────────────────
const createStaffSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.string().toLowerCase(),
  phone: z.string().optional(),
  specializations: z.array(z.string()).optional(),
});

const updateStaffSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  specializations: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

// ─── GET /api/v1/users — List all staff ──────────────────────────────────
export const getAllStaff = async (req, res, next) => {
  try {
    const { role, isActive } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const staff = await User.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 });

    res.json({ success: true, count: staff.length, data: staff });
  } catch (err) { next(err); }
};

// ─── GET /api/v1/users/:id ────────────────────────────────────────────────
export const getStaffById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-passwordHash');
    if (!user) { res.status(404); throw new Error('Staff member not found'); }
    res.json({ success: true, data: user });
  } catch (err) { next(err); }
};

// ─── POST /api/v1/users — Create staff ───────────────────────────────────
export const createStaff = async (req, res, next) => {
  try {
    const data = createStaffSchema.parse(req.body);
    const exists = await User.findOne({ email: data.email });
    if (exists) { res.status(400); throw new Error('Email already in use'); }

    const user = await User.create({
      name: data.name, email: data.email, passwordHash: data.password,
      role: data.role, phone: data.phone, specializations: data.specializations || [],
    });

    res.status(201).json({
      success: true, message: 'Staff account created',
      data: { _id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── PATCH /api/v1/users/:id ─────────────────────────────────────────────
export const updateStaff = async (req, res, next) => {
  try {
    const data = updateStaffSchema.parse(req.body);
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('Staff member not found'); }

    Object.assign(user, data);
    await user.save();

    const updated = user.toObject();
    delete updated.passwordHash;
    res.json({ success: true, message: 'Staff updated', data: updated });
  } catch (err) {
    if (err.name === 'ZodError') return res.status(400).json({ success: false, message: 'Validation failed', errors: err.errors });
    next(err);
  }
};

// ─── DELETE /api/v1/users/:id — Soft delete ──────────────────────────────
export const deactivateStaff = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('Staff member not found'); }
    if (user._id.toString() === req.user._id.toString()) {
      res.status(400); throw new Error('Cannot deactivate your own account');
    }
    user.isActive = false;
    await user.save();
    res.json({ success: true, message: 'Staff account deactivated' });
  } catch (err) { next(err); }
};

// ─── POST /api/v1/users/:id/reset-password ───────────────────────────────
export const resetStaffPassword = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) { res.status(404); throw new Error('Staff member not found'); }
    
    // Auto-generate an 8-character secure random password
    const tempPassword = crypto.randomBytes(4).toString('hex');
    
    user.passwordHash = tempPassword; // pre-save hook re-hashes
    await user.save();

    // Send email to staff member
    const emailHtml = `
      <div style="font-family: sans-serif; padding: 20px;">
        <h2>Password Reset</h2>
        <p>Hello ${user.name},</p>
        <p>Your account password has been reset by the administrator.</p>
        <p>Your new temporary password is: <strong style="font-size: 24px; color: #2563EB;">${tempPassword}</strong></p>
        <p>Please log in and change your password immediately.</p>
      </div>
    `;
    await sendEmail({ to: user.email, subject: 'Your New Temporary Password', html: emailHtml });

    res.json({ success: true, message: 'Password reset and email sent successfully' });
  } catch (err) {
    next(err);
  }
};
