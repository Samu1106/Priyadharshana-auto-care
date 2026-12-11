import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import User from './src/models/User.js';

const migrate = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    const res = await User.updateMany({ role: 'admin' }, { $set: { role: 'owner' } });
    console.log(`Migrated ${res.modifiedCount} admin users to owner`);
    
    process.exit(0);
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
};

migrate();
