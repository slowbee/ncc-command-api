import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB } from './src/config/database';
import { User } from './src/models/User.model';
import { Exam } from './src/models/Exam.model';
import { ExamResult } from './src/models/ExamResult.model';
import { Event } from './src/models/Event.model';
import { Attendance } from './src/models/Attendance.model';

dotenv.config();

const seedDatabase = async () => {
  try {
    // Only connect if not already connected
    if (mongoose.connection.readyState === 0) {
      await connectDB();
    }

    console.log('🧹 Clearing existing data...');
    await User.deleteMany({});
    await Exam.deleteMany({});
    await ExamResult.deleteMany({});
    await Event.deleteMany({});
    await Attendance.deleteMany({});

    console.log('👤 Creating Unit Admin & PI Staff...');
    const admin = new User({
      name: 'Subedar Major Singh',
      serviceNumber: 'MH/PI/001',
      email: 'pi.staff@ncc.com',
      phone: '9876543210',
      passwordHash: 'password',
      role: 'unit',
      wing: 'army',
      isActive: true,
    });
    await admin.save({ validateBeforeSave: false });

    console.log('👤 Creating Senior Cadets...');
    const seniorCadet = new User({
      name: 'SUO Vikram Rathore',
      serviceNumber: 'MH/SD/21/000001',
      email: 'suo@ncc.com',
      phone: '9876543211',
      passwordHash: 'password',
      role: 'senior_cadet',
      wing: 'army',
      rank: 'SUO',
      company: 'A',
      platoon: '1',
      isActive: true,
    });
    await seniorCadet.save({ validateBeforeSave: false });

    console.log('👥 Generating 30 Cadets...');
    const cadets = [];
    const firstNames = ['Arjun', 'Rahul', 'Aditya', 'Rohan', 'Amit', 'Neha', 'Pooja', 'Anjali', 'Kavita', 'Sneha'];
    const lastNames = ['Sharma', 'Verma', 'Patil', 'Deshmukh', 'Joshi', 'Kulkarni', 'Mehta', 'Nair', 'Singh', 'Kumar'];
    
    for (let i = 1; i <= 30; i++) {
      const fName = firstNames[Math.floor(Math.random() * firstNames.length)];
      const lName = lastNames[Math.floor(Math.random() * lastNames.length)];
      const svcNumber = `MH/SD/23/${String(1000 + i).padStart(6, '0')}`;
      
      const cadet = new User({
        name: `${fName} ${lName}`,
        serviceNumber: svcNumber,
        email: `cadet${i}@ncc.com`,
        phone: `90000${String(i).padStart(5, '0')}`,
        passwordHash: await bcrypt.hash('password', 12),
        role: 'cadet',
        wing: 'army',
        rank: 'Cadet',
        company: 'A',
        platoon: i % 2 === 0 ? '1' : '2',
        isActive: true,
      });
      cadets.push(cadet);
    }
    await User.insertMany(cadets);

    console.log('📅 Creating Events & Attendance...');
    const events = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date();
      d.setDate(d.getDate() - (i * 7)); // past weekends
      
      const event = new Event({
        title: `Regular Sunday Parade ${i+1}`,
        description: 'Basic drill and weapon training.',
        type: 'parade',
        date: d,
        location: 'College Ground',
        wing: 'all',
        createdBy: admin._id,
      });
      events.push(event);
    }
    await Event.insertMany(events);

    const attendanceRecords = [];
    for (const event of events) {
      for (const cadet of cadets) {
        // 80% chance of being present
        const isPresent = Math.random() > 0.2;
        attendanceRecords.push({
          userId: cadet._id,
          eventId: event._id,
          status: isPresent ? 'present' : 'absent',
          markedBy: admin._id,
          date: new Date(),
        });
      }
    }
    await Attendance.insertMany(attendanceRecords);

    console.log('📝 Creating Exams & Results...');
    const exam1 = new Exam({
      title: 'Basic Drill & Commands Exam',
      description: 'Test your knowledge on basic drill commands and formations.',
      wing: 'all',
      createdBy: admin._id,
      durationMinutes: 15,
      passingScore: 50,
      questions: [
        { text: 'What is the command for "Attention"?', options: ['Vishram', 'Savdhaan', 'Tej Chal', 'Dahine Mud'], correctOptionIndex: 1, points: 10 },
        { text: 'Which foot do you lead with when marching?', options: ['Right', 'Left', 'Either', 'Jump'], correctOptionIndex: 1, points: 10 },
      ]
    });
    
    const exam2 = new Exam({
      title: 'Map Reading basics',
      description: 'Understand the basics of topographic maps.',
      wing: 'all',
      createdBy: admin._id,
      durationMinutes: 20,
      passingScore: 60,
      questions: [
        { text: 'What does blue color represent on a map?', options: ['Forest', 'Water', 'Roads', 'Mountains'], correctOptionIndex: 1, points: 10 },
        { text: 'How many Norths are there in map reading?', options: ['1', '2', '3', '4'], correctOptionIndex: 2, points: 10 },
      ]
    });
    await Exam.insertMany([exam1, exam2]);

    const examResults = [];
    for (const exam of [exam1, exam2]) {
      for (const cadet of cadets) {
        // Random score (either they get 0, 10, or 20)
        const q1Correct = Math.random() > 0.2;
        const q2Correct = Math.random() > 0.3;
        const score = (q1Correct ? 10 : 0) + (q2Correct ? 10 : 0);
        
        examResults.push({
          userId: cadet._id,
          examId: exam._id,
          score,
          totalPoints: 20,
          passed: (score / 20) * 100 >= exam.passingScore,
          answers: [
            { questionIndex: 0, selectedOptionIndex: q1Correct ? exam.questions[0].correctOptionIndex : 0 },
            { questionIndex: 1, selectedOptionIndex: q2Correct ? exam.questions[1].correctOptionIndex : 0 }
          ],
          completedAt: new Date(),
        });
      }
    }
    await ExamResult.insertMany(examResults);

    // Calculate attendance % and total points for all cadets
    for (const cadet of cadets) {
      const userAtt = attendanceRecords.filter(r => r.userId === cadet._id);
      const presentCount = userAtt.filter(r => r.status === 'present').length;
      const attPct = Math.round((presentCount / 5) * 100);
      
      const userRes = examResults.filter(r => r.userId === cadet._id);
      const totalPts = userRes.reduce((acc, curr) => acc + curr.score, 0);

      await User.findByIdAndUpdate(cadet._id, {
        attendancePercentage: attPct,
        totalPoints: totalPts
      });
    }

    console.log('✅ Database seeded successfully!');
    console.log('----------------------------------------------------');
    console.log('🧪 TEST CREDENTIALS:');
    console.log('PI Staff (Unit Admin): MH/PI/001 | Pass: password');
    console.log('Senior Cadet: MH/SD/21/000001 | Pass: password');
    console.log('Normal Cadet 1: MH/SD/23/001001 | Pass: password');
    console.log('----------------------------------------------------');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
};

seedDatabase();
