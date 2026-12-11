import User from '../models/User.js';
import Customer from '../models/Customer.js';

export const seedDemoUsers = async () => {
  try {
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      await User.create([
        { name: 'Demo Owner', email: 'owner@demo.com', passwordHash: 'password123', role: 'owner', isActive: true },
        { name: 'Demo Mechanic', email: 'mechanic@demo.com', passwordHash: 'password123', role: 'employee', isActive: true },
      ]);
      console.log('✅ Demo staff seeded');
    }

    const customerCount = await Customer.countDocuments();
    if (customerCount === 0) {
      await Customer.create([
        { name: 'Demo Customer', email: 'customer@demo.com', passwordHash: 'password123', phone: '0771234567', registrationSource: 'self' },
      ]);
      console.log('✅ Demo customer seeded');
    }
  } catch (err) {
    console.error('Failed to seed users', err);
  }
};
