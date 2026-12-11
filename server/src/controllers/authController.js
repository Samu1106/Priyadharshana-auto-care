import { z } from 'zod';
import User from '../models/User.js';
import Customer from '../models/Customer.js';
import { generateTokenAndSetCookie } from '../utils/tokenUtils.js';
import { sendEmail } from '../utils/sendEmail.js';
import { sendSMS } from '../utils/smsUtils.js';
import crypto from 'crypto';

// ─── Zod Schemas ─────────────────────────────────────────────────────────
const customerRegisterSchema = z.object({
  name: z.string().min(2),
  email: z.string().email().optional().or(z.literal('')),
  password: z.string().min(8),
  phone: z.string().min(9),
  verificationMethod: z.string().optional(), // 'email' or 'sms'
});

const staffRegisterSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.string().toLowerCase(),
  phone: z.string().optional(),
  specializations: z.array(z.string()).optional(),
});

const loginSchema = z.object({
  email: z.string().min(1), // this acts as email or phone
  password: z.string().min(1),
});

// ─── OTP Utilities ─────────────────────────────────────────────────────────
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString(); // 6 digit OTP
};

// ─── Customer Self-Registration ───────────────────────────────────────────
export const registerCustomer = async (req, res, next) => {
  try {
    const data = customerRegisterSchema.parse(req.body);

    // If email is empty string, set it to undefined so it doesn't violate unique sparse index
    if (data.email === '') data.email = undefined;

    let customer = await Customer.findOne({ 
      $or: [
        ...(data.email ? [{ email: data.email }] : []),
        { phone: data.phone }
      ]
    });
    
    // If exists and verified, reject.
    if (customer) {
      if (customer.isVerified) {
        res.status(400);
        throw new Error(customer.phone === data.phone ? 'Phone number already in use' : 'Email already in use');
      }
      // If not verified, we can overwrite the unverified account
      customer.name = data.name;
      customer.passwordHash = data.password;
      if (data.email) customer.email = data.email;
      customer.phone = data.phone;
    } else {
      customer = new Customer({
        name: data.name,
        email: data.email,
        passwordHash: data.password,
        phone: data.phone,
        registrationSource: 'self',
        isVerified: false,
      });
    }

    const otp = generateOTP();
    customer.otp = crypto.createHash('sha256').update(otp).digest('hex');
    customer.otpExpires = Date.now() + 10 * 60 * 1000; // 10 minutes

    await customer.save();

    const method = data.verificationMethod === 'sms' && data.phone ? 'sms' : 'email';

    if (method === 'sms') {
      const message = `Your Priyadharshana Auto Care verification code is: ${otp}. Valid for 10 minutes.`;
      await sendSMS(customer.phone, message);
    } else {
      const emailHtml = `
        <div style="font-family: sans-serif; padding: 20px;">
          <h2>Verify Your Account</h2>
          <p>Hello ${customer.name},</p>
          <p>Your verification code is: <strong style="font-size: 24px; color: #2563EB;">${otp}</strong></p>
          <p>This code will expire in 10 minutes.</p>
        </div>
      `;
      await sendEmail({ to: customer.email, subject: 'Verify your account', html: emailHtml });
    }

    res.status(201).json({
      success: true,
      message: `OTP sent successfully via ${method.toUpperCase()}`,
      verificationRequired: true,
      email: customer.email,
      phone: customer.phone,
      method,
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      res.status(400);
      return res.json({ success: false, message: 'Validation failed', errors: error.errors });
    }
    next(error);
  }
};

// ─── Verify OTP ──────────────────────────────────────────────────────────
export const verifyOTP = async (req, res, next) => {
  try {
    const { email, phone, otp } = req.body;
    if ((!email && !phone) || !otp) {
      res.status(400);
      throw new Error('Email or Phone, and OTP are required');
    }

    const customer = await Customer.findOne({ 
      $or: [
        ...(email ? [{ email }] : []),
        ...(phone ? [{ phone }] : [])
      ]
    });
    if (!customer) {
      res.status(404);
      throw new Error('User not found');
    }

    if (customer.isVerified) {
      res.status(400);
      throw new Error('User is already verified');
    }

    if (!customer.otp || !customer.otpExpires || Date.now() > customer.otpExpires) {
      res.status(400);
      throw new Error('OTP has expired or is invalid. Please request a new one.');
    }

    const hashedInput = crypto.createHash('sha256').update(otp).digest('hex');
    if (hashedInput !== customer.otp) {
      res.status(400);
      throw new Error('Invalid OTP');
    }

    // Verify
    customer.isVerified = true;
    customer.otp = undefined;
    customer.otpExpires = undefined;
    await customer.save();

    generateTokenAndSetCookie(res, customer._id, 'customer');

    res.status(200).json({
      success: true,
      message: 'Account verified successfully',
      user: {
        _id: customer._id,
        name: customer.name,
        email: customer.email,
        phone: customer.phone,
        profilePhoto: customer.profilePhoto,
        role: 'customer',
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── Resend OTP ──────────────────────────────────────────────────────────
export const resendOTP = async (req, res, next) => {
  try {
    const { email, phone, method } = req.body;

    if (!email && !phone) {
      res.status(400);
      throw new Error('Email or Phone is required to resend OTP');
    }

    const customer = await Customer.findOne({ 
      $or: [
        ...(email ? [{ email }] : []),
        ...(phone ? [{ phone }] : [])
      ]
    });
    if (!customer) {
      res.status(404);
      throw new Error('User not found');
    }
    if (customer.isVerified) {
      res.status(400);
      throw new Error('User is already verified');
    }

    const otp = generateOTP();
    customer.otp = crypto.createHash('sha256').update(otp).digest('hex');
    customer.otpExpires = Date.now() + 10 * 60 * 1000;
    await customer.save();

    const finalMethod = method === 'sms' && customer.phone ? 'sms' : 'email';

    if (finalMethod === 'sms') {
      const message = `Your Priyadharshana Auto Care verification code is: ${otp}. Valid for 10 minutes.`;
      await sendSMS(customer.phone, message);
    } else {
      const emailHtml = `
        <div style="font-family: sans-serif; padding: 20px;">
          <h2>Verify Your Account</h2>
          <p>Hello ${customer.name},</p>
          <p>Your verification code is: <strong style="font-size: 24px; color: #2563EB;">${otp}</strong></p>
          <p>This code will expire in 10 minutes.</p>
        </div>
      `;
      await sendEmail({ to: customer.email, subject: 'Verify your account', html: emailHtml });
    }

    res.status(200).json({
      success: true,
      message: `OTP resent via ${finalMethod.toUpperCase()}`,
      method: finalMethod
    });
  } catch (error) {
    next(error);
  }
};

// ─── Staff Registration (Owner/Admin only) ────────────────────────────────
export const registerStaff = async (req, res, next) => {
  try {
    const data = staffRegisterSchema.parse(req.body);

    const exists = await User.findOne({ email: data.email });
    if (exists) {
      res.status(400);
      throw new Error('Email already in use');
    }

    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash: data.password,
      role: data.role,
      phone: data.phone,
      specializations: data.specializations || [],
    });

    res.status(201).json({
      success: true,
      message: 'Staff account created',
      user: { _id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      res.status(400);
      return res.json({ success: false, message: 'Validation failed', errors: error.errors });
    }
    next(error);
  }
};

// ─── Login (All Roles) ────────────────────────────────────────────────────
export const login = async (req, res, next) => {
  try {
    const data = loginSchema.parse(req.body);
    const { email, password } = data; // email here acts as email or phone

    // 1. Try Customer
    let user = await Customer.findOne({
      $or: [{ email: email }, { phone: email }]
    });
    let role = 'customer';

    // 2. Try Staff/Owner
    if (!user) {
      const { default: User } = await import('../models/User.js');
      user = await User.findOne({
        $or: [{ email: email }, { phone: email }]
      });
      role = user?.role ? user.role.toLowerCase() : 'staff';
    }

    if (!user || !user.isActive) {
      res.status(401);
      throw new Error('Invalid email or password');
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      res.status(401);
      throw new Error('Invalid email or password');
    }

    generateTokenAndSetCookie(res, user._id, role);

    res.json({
      success: true,
      message: 'Login successful',
      user: { 
        _id: user._id, 
        name: user.name, 
        email: user.email, 
        phone: user.phone,
        profilePhoto: user.profilePhoto,
        role 
      },
    });
  } catch (error) {
    if (error.name === 'ZodError') {
      res.status(400);
      return res.json({ success: false, message: 'Validation failed', errors: error.errors });
    }
    next(error);
  }
};

// ─── Logout ───────────────────────────────────────────────────────────────
export const logout = (_req, res) => {
  // Must mirror EVERY attribute used in generateTokenAndSetCookie so the
  // browser recognises this as the same cookie and actually deletes it.
  res.cookie('token', '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && process.env.HTTPS === 'true',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    expires: new Date(0),   // Immediately expired
    path: '/',
  });
  res.json({ success: true, message: 'Logged out successfully' });
};

// ─── Get Current User ─────────────────────────────────────────────────────
export const getMe = (req, res) => {
  const user = req.user;
  res.json({
    success: true,
    user: {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      profilePhoto: user.profilePhoto,
      specializations: user.specializations,
      vehicles: user.vehicles,
      address: user.address,
    },
  });
};

// ─── Update Profile Photo ───────────────────────────────────────────────────
export const updateProfilePhoto = async (req, res, next) => {
  try {
    const { photoUrl } = req.body;
    if (!photoUrl) {
      res.status(400);
      throw new Error('Photo URL is required');
    }

    const user = req.user;
    
    // Use updateOne to avoid validation errors on excluded fields (like passwordHash)
    await user.constructor.updateOne(
      { _id: user._id },
      { $set: { profilePhoto: photoUrl } }
    );

    res.json({
      success: true,
      message: 'Profile photo updated',
      profilePhoto: photoUrl
    });
  } catch (error) {
    next(error);
  }
};

// ─── Update Password ────────────────────────────────────────────────────────
export const updatePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      res.status(400);
      throw new Error('Current and new passwords are required');
    }

    // Re-fetch user to get the passwordHash which is excluded in req.user
    const fullUser = await req.user.constructor.findById(req.user._id);
    if (!fullUser) {
      res.status(404);
      throw new Error('User not found');
    }

    const isMatch = await fullUser.matchPassword(currentPassword);
    
    if (!isMatch) {
      res.status(400);
      throw new Error('Incorrect current password');
    }

    fullUser.passwordHash = newPassword;
    await fullUser.save();

    res.json({
      success: true,
      message: 'Password updated successfully'
    });
  } catch (err) {
    next(err);
  }
};

// ─── Update Profile (Email/Phone) ───────────────────────────────────────────
export const updateProfile = async (req, res, next) => {
  try {
    const { email, phone } = req.body;
    
    // Email uniqueness check
    if (email && email !== req.user.email) {
      const { default: User } = await import('../models/User.js');
      const { default: Customer } = await import('../models/Customer.js');
      
      const userExists = await User.findOne({ email });
      const custExists = await Customer.findOne({ email });
      
      if (userExists || custExists) {
        res.status(400);
        throw new Error('Email is already registered');
      }
    }

    const updateData = {};
    if (email) updateData.email = email;
    if (phone) updateData.phone = phone;

    await req.user.constructor.updateOne({ _id: req.user._id }, { $set: updateData });

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: updateData
    });
  } catch (err) {
    next(err);
  }
};
