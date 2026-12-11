import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Customer from '../models/Customer.js';

// ─── Protect Route (verify JWT cookie) ────────────────────────────────────
export const protect = async (req, res, next) => {
  try {
    const token = req.cookies?.token;

    if (!token) {
      res.status(401);
      throw new Error('Not authorized — no token');
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check both staff and customer collections
    let user = await User.findById(decoded.id).select('-passwordHash');
    if (!user) {
      user = await Customer.findById(decoded.id).select('-passwordHash');
      if (user) user.role = 'customer'; // Attach role for customer docs
    }

    if (!user || !user.isActive) {
      res.status(401);
      throw new Error('Not authorized — user not found or inactive');
    }

    req.user = user;
    // ─── Always normalize role to lowercase so all downstream comparisons are consistent ───
    if (req.user.role) req.user.role = req.user.role.toLowerCase();
    next();
  } catch (error) {
    if (!res.headersSent) {
      res.status(401).json({ success: false, message: error.message });
    }
  }
};

// ─── Role Authorization Middleware ────────────────────────────────────────
export const requireRole = (...roles) => {
  return (req, res, next) => {
    const userRole = (req.user?.role || '').toLowerCase();
    const allowedRoles = roles.map((r) => r.toLowerCase());
    if (!req.user || !allowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Access denied — requires role: ${roles.join(' or ')}`,
      });
    }
    next();
  };
};
