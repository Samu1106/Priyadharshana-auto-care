import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

import User from './src/models/User.js';
import Customer from './src/models/Customer.js';
import Notification from './src/models/Notification.js';

// Reusing existing SMS utils logic for mock output
const sendMockSMS = (phone, message) => {
  const formattedPhone = phone?.startsWith('0') ? `+94${phone.substring(1)}` : phone;
  console.log(`\n======================================================`);
  console.log(`💬 [MOCK SMS SENT to ${formattedPhone}]`);
  console.log(`------------------------------------------------------`);
  console.log(`${message}`);
  console.log(`======================================================\n`);
};

async function seedNotifications() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to DB');

    // Find Owner
    const owner = await User.findOne({ role: 'owner' });
    // Find Mechanic
    const mechanic = await User.findOne({ role: 'employee' });
    // Find Customer
    const customer = await Customer.findOne();

    if (!owner || !mechanic || !customer) {
      console.log('Could not find all required users (owner, mechanic, customer)');
      process.exit(1);
    }

    // 1. Owner Notification
    await Notification.create({
      userId: owner._id,
      title: 'Low Stock Warning',
      message: 'Engine Oil is running below minimum threshold.',
      type: 'general',
      isRead: false
    });
    console.log(`Created notification for Owner (${owner.name})`);

    // 2. Mechanic Notification & SMS
    await Notification.create({
      userId: mechanic._id,
      title: 'Job Assignment',
      message: 'You have been assigned to repair Vehicle ABC-1234.',
      type: 'job_card',
      isRead: false
    });
    console.log(`Created notification for Mechanic (${mechanic.name})`);
    sendMockSMS(mechanic.phone, "PRIYADHARSHANA AUTO CARE:\nYou have been assigned a new job for Vehicle ABC-1234.\nPlease check the system for details.");

    // 3. Customer Notification
    await Notification.create({
      customerId: customer._id,
      title: 'Vehicle Ready for Pickup',
      message: 'Your Nissan GTR (ABC-1234) service is complete and ready for pickup.',
      type: 'job_card',
      isRead: false
    });
    console.log(`Created notification for Customer (${customer.name})`);

    console.log('\n✅ Seeding complete!');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}

seedNotifications();
