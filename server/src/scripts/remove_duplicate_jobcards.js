import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

import JobCard from '../models/JobCard.js';

const run = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    // Find all active job cards
    const activeJobCards = await JobCard.find({
      'currentMilestone.stage': { $ne: 'Ready for Pickup' }
    });

    // Group by vehicleId
    const vehicleMap = {};
    activeJobCards.forEach(jc => {
      const vid = jc.vehicleId.toString();
      if (!vehicleMap[vid]) vehicleMap[vid] = [];
      vehicleMap[vid].push(jc);
    });

    let deletedCount = 0;

    for (const [vid, cards] of Object.entries(vehicleMap)) {
      if (cards.length > 1) {
        console.log(`Vehicle ${vid} has ${cards.length} active job cards.`);
        // Sort by createdAt descending (newest first) or by milestone progress
        // Actually, let's keep the one that is furthest along, or if same, the newest.
        const stageRank = {
          'Checked-in': 1,
          'Under Diagnosis': 2,
          'Awaiting Parts Approval': 3,
          'Active Repair': 4,
          'Testing & Quality Check': 5
        };

        cards.sort((a, b) => {
          const rankA = stageRank[a.currentMilestone.stage] || 0;
          const rankB = stageRank[b.currentMilestone.stage] || 0;
          if (rankA !== rankB) return rankB - rankA; // Higher rank first
          return new Date(b.createdAt) - new Date(a.createdAt); // Newer first
        });

        console.log(`Keeping JobCard: ${cards[0]._id} (${cards[0].currentMilestone.stage})`);
        
        // Delete the rest
        for (let i = 1; i < cards.length; i++) {
          console.log(`Deleting Duplicate JobCard: ${cards[i]._id} (${cards[i].currentMilestone.stage})`);
          await JobCard.findByIdAndDelete(cards[i]._id);
          deletedCount++;
        }
      }
    }

    console.log(`Cleanup complete. Deleted ${deletedCount} duplicate job cards.`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

run();
