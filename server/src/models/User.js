import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['owner', 'employee', 'customer'],
      required: true,
      set: (v) => (typeof v === 'string' ? v.toLowerCase() : v),
    },
    phone: { type: String, trim: true },
    profilePhoto: { type: String, default: '' },
    specializations: {
      type: [String],
      enum: ['Engine', 'Electrical', 'Body Work', 'Transmission', 'Brakes', 'AC & Cooling', 'Suspension', 'General'],
      default: [],
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Hash password before save
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  next();
});

// Compare password
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.passwordHash);
};

const User = mongoose.model('User', userSchema);
export default User;
