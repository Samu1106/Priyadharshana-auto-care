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
    }).populate('vehicleId').populate('appointmentId');

    // Group by vehicle registration number (or vehicleId) AND some proximity in time (e.g., created on the same day)
    // To be safe, we will group by: customerId + vehicle registration + date (YYYY-MM-DD)
    const historyMap = {};

    completedJobCards.forEach(jc => {
      const custId = jc.customerId.toString();
      const regNo = jc.vehicleId ? jc.vehicleId.registrationNumber : 'unknown';
      const dateStr = jc.createdAt.toISOString().split('T')[0];
      
      const key = `${custId}_${regNo}_${dateStr}`;
      
      if (!historyMap[key]) historyMap[key] = [];
      historyMap[key].push(jc);
    });

    let deletedCount = 0;

    for (const [key, cards] of Object.entries(historyMap)) {
      if (cards.length > 1) {
        console.log(`Found ${cards.length} duplicates for key: ${key}`);
        
        // Keep the one with the most recent actualCompletionDate or updatedAt, or just the first one
        cards.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));

        console.log(`Keeping JobCard: ${cards[0]._id}`);
        
        // Delete the rest
        for (let i = 1; i < cards.length; i++) {
          console.log(`Deleting Duplicate Completed JobCard: ${cards[i]._id}`);
          await JobCard.findByIdAndDelete(cards[i]._id);
          deletedCount++;
        }
      }
    }

    console.log(`Cleanup complete. Deleted ${deletedCount} duplicate completed job cards in history.`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

run();
