import mongoose from 'mongoose';

const vehicleSchema = new mongoose.Schema(
  {
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    make: { type: String, required: true, trim: true },
    model: { type: String, required: true, trim: true },
    year: { type: Number, required: true },
    registrationNumber: { type: String, required: true, unique: true, uppercase: true, trim: true },
    vin: { type: String, trim: true, default: null }, // Optional VIN
    color: { type: String, trim: true },
    mileage: { type: Number, default: 0 },
    fuelType: {
      type: String,
      required: true,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Vehicle = mongoose.model('Vehicle', vehicleSchema);
export default Vehicle;
