import mongoose from 'mongoose';

const SERVICES = [
  'Oil Change', 'Brake Service', 'Engine Repair', 'Electrical', 'AC & Cooling',
  'Transmission', 'Suspension', 'Tire Service', 'Body Work', 'Diagnostics',
  'Full Service', 'Other',
];

const appointmentSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
    date: { type: Date, required: true },
    timeSlot: { type: String, required: true }, // e.g. "09:00-10:00"
    services: {
      type: [String],
      validate: [(arr) => arr.length > 0, 'At least one service required'],
    },
    description: { type: String, trim: true },
    images: { type: [String], default: [] }, // Cloudinary URLs
    status: {
      type: String,
      default: 'pending',
    },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    jobCardId: { type: mongoose.Schema.Types.ObjectId, ref: 'JobCard', default: null },
  },
  { timestamps: true }
);

// Index for slot availability queries
appointmentSchema.index({ date: 1, timeSlot: 1, status: 1 });

const Appointment = mongoose.model('Appointment', appointmentSchema);
export default Appointment;
