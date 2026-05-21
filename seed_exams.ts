import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from './src/config/database';
import { User } from './src/models/User.model';
import { Exam } from './src/models/Exam.model';

dotenv.config();

const seedExams = async () => {
  try {
    await connectDB();
    
    // Find or create a unit admin user to act as creator
    let admin = await User.findOne({ role: 'unit' });
    if (!admin) {
      admin = new User({
        name: 'Unit Admin',
        serviceNumber: 'ADMIN123',
        email: 'admin@ncc.com',
        phone: '1234567890',
        passwordHash: 'password123',
        role: 'unit',
        wing: 'army'
      });
      await admin.save();
    }

    const exams = [
      {
        title: 'Basic Drill & Commands Exam',
        description: 'Test your knowledge on basic drill commands and formations.',
        wing: 'all',
        createdBy: admin._id,
        durationMinutes: 15,
        passingScore: 50,
        questions: [
          { text: 'What is the command for "Attention"?', options: ['Vishram', 'Savdhaan', 'Tej Chal', 'Dahine Mud'], correctOptionIndex: 1, points: 5 },
          { text: 'Which foot do you lead with when marching?', options: ['Right', 'Left', 'Either', 'Jump'], correctOptionIndex: 1, points: 5 },
          { text: 'How many paces in "Khuli Line Chal"?', options: ['1', '1.5', '2', '3'], correctOptionIndex: 1, points: 5 }
        ]
      },
      {
        title: 'Weapon Training: .22 Rifle',
        description: 'Assessment on parts and handling of .22 Deluxe Rifle.',
        wing: 'all',
        createdBy: admin._id,
        durationMinutes: 20,
        passingScore: 60,
        questions: [
          { text: 'What is the caliber of the .22 rifle?', options: ['.22 inches', '.22 mm', '.22 cm', '2.2 mm'], correctOptionIndex: 0, points: 10 },
          { text: 'What is the effective range of the .22 rifle?', options: ['25 yards', '50 yards', '100 yards', '200 yards'], correctOptionIndex: 0, points: 10 },
        ]
      }
    ];

    await Exam.insertMany(exams);
    console.log('✅ Exams seeded successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
};

seedExams();
