import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from './src/config/database';
import { User } from './src/models/User.model';
import { Order } from './src/models/Order.model';

dotenv.config();

const seedOrders = async () => {
  try {
    if (mongoose.connection.readyState === 0) {
      await connectDB();
    }

    const admin = await User.findOne({ role: 'unit' });
    if (!admin) {
      console.log('No unit admin found, skipping order seeding.');
      process.exit(0);
    }

    const newOrder = new Order({
      orderNumber: 'ORD-101',
      title: 'Mandatory Sunday Parade',
      content: 'All cadets must report to the college ground by 0700 hours sharp on Sunday. Proper turn-out is expected. Those failing to report will face disciplinary action. Breakfast will be provided after the drill.',
      priority: 'urgent',
      type: 'parade',
      targetRole: 'all',
      targetUnit: admin._id,
      createdBy: admin._id,
      createdAt: new Date(),
    });

    await newOrder.save();
    console.log('✅ Order seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding orders failed:', error);
    process.exit(1);
  }
};

seedOrders();
