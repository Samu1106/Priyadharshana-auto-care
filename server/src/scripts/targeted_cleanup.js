import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import JobCard from '../models/JobCard.js';
import Vehicle from '../models/Vehicle.js';
import Appointment from '../models/Appointment.js';

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    // Find all completed job cards
    const completedJobCards = await JobCard.find({
      'currentMilestone.stage': 'Ready for Pickup'
    }).populate('vehicleId');

    const cshCards = completedJobCards.filter(jc => jc.vehicleId && jc.vehicleId.registrationNumber === 'CSH-6578');

    console.log(`Found ${cshCards.length} completed job cards for CSH-6578`);

    if (cshCards.length > 1) {
      // Sort by latest createdAt
      cshCards.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      console.log(`Keeping JobCard: ${cshCards[0]._id} (${cshCards[0].requestedServices})`);

      for (let i = 1; i < cshCards.length; i++) {
        console.log(`Deleting duplicate completed job card: ${cshCards[i]._id} (${cshCards[i].requestedServices})`);
        await JobCard.findByIdAndDelete(cshCards[i]._id);
      }
    }

    // Let's also check for vehicle duplicates for this user, just in case
    const cshVehicles = await Vehicle.find({ registrationNumber: 'CSH-6578' });
    console.log(`Found ${cshVehicles.length} vehicle records for CSH-6578`);
    if (cshVehicles.length > 1) {
       // keep newest
       cshVehicles.sort((a,b) => new Date(b.createdAt) - new Date(a.createdAt));
       for(let i=1; i < cshVehicles.length; i++) {
           console.log(`Deleting duplicate vehicle: ${cshVehicles[i]._id}`);
           await Vehicle.findByIdAndDelete(cshVehicles[i]._id);
       }
    }

    console.log('Cleanup complete.');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

run();
