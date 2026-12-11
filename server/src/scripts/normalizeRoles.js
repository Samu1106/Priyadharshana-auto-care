/**
 * normalizeRoles.js - One-time migration script
 *
 * Normalizes all role fields in the `users` collection to lowercase.
 * Run once with: node src/scripts/normalizeRoles.js
 *
 * Safe to re-run - only updates records where role contains uppercase letters.
 */

import 'dotenv/config';
import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('ERROR: MONGODB_URI is not defined in .env');
  process.exit(1);
}

async function normalizeRoles() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('Connected to MongoDB');

    const db = mongoose.connection.db;
    const col = db.collection('users');

    // Find all users with a role containing any uppercase character
    const usersToFix = await col.find({ role: /[A-Z]/ }).toArray();

    if (usersToFix.length === 0) {
      console.log('All user roles are already lowercase -- no changes needed.');
      return;
    }

    console.log('Found ' + usersToFix.length + ' user(s) with non-lowercase roles:');
    for (const u of usersToFix) {
      console.log('  email=' + u.email + '  role: ' + u.role + '  =>  ' + u.role.toLowerCase());
    }

    const bulkOps = usersToFix.map((u) => ({
      updateOne: {
        filter: { _id: u._id },
        update: { $set: { role: u.role.toLowerCase() } },
      },
    }));

    const result = await col.bulkWrite(bulkOps);
    console.log('Normalized ' + result.modifiedCount + ' user role(s) to lowercase successfully.');

  } catch (err) {
    console.error('Migration failed: ' + err.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
}

normalizeRoles();

