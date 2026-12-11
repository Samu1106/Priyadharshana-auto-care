import jwt from 'jsonwebtoken';

if (!process.env.JWT_SECRET) {
  throw new Error('FATAL ERROR: JWT_SECRET is not defined in the environment variables.');
}

// ─── Generate JWT + Set HttpOnly Cookie ──────────────────────────────────
export const generateTokenAndSetCookie = (res, userId, role) => {
  const normalizedRole = (typeof role === 'string' ? role : '').toLowerCase();
  const token = jwt.sign({ id: userId, role: normalizedRole }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' && process.env.HTTPS === 'true',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    path: '/',  // Explicit — must match the path used in logout to clear properly
  });

  return token;
};

// ─── Generate Parts Approval JWT (48h) ───────────────────────────────────
export const generateApprovalToken = (jobCardId) => {
  return jwt.sign(
    { jobCardId, action: 'parts-approval' },
    process.env.JWT_SECRET,
    { expiresIn: '48h' }
  );
};

// ─── Verify Any JWT ───────────────────────────────────────────────────────
export const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};
