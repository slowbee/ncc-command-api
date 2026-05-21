import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User } from '../models/User.model';
import { Exam } from '../models/Exam.model';
import { ExamResult } from '../models/ExamResult.model';
import { Event } from '../models/Event.model';
import { Attendance } from '../models/Attendance.model';
import { Order } from '../models/Order.model';
import { StudyMaterial } from '../models/StudyMaterial.model';
import { Lesson } from '../models/Lesson.model';
import { Question } from '../models/Question.model';
import { Chat } from '../models/Chat.model';
import { LeaveForm } from '../models/LeaveForm.model';
import { logger } from './logger';

export const seedDatabaseIfEmpty = async () => {
  try {
    const userCount = await User.countDocuments({});
    if (userCount > 0) {
      logger.info('Database already contains users. Skipping automatic seeding.');
      return;
    }

    logger.info('🧹 Database is empty. Starting automatic seeding of NCC Command data...');

    // Hash password once to drastically speed up seeding (from ~5s to <100ms)
    const defaultPasswordHash = await bcrypt.hash('password', 12);

    logger.info('👤 Creating Unit Admin & PI Staff...');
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

    logger.info('👤 Creating Senior Cadets...');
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

    logger.info('👥 Generating 30 Cadets...');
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
        passwordHash: defaultPasswordHash,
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

    logger.info('📅 Creating Events & Attendance...');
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

    logger.info('📝 Creating Exams & Results...');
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
      const userAtt = attendanceRecords.filter(r => r.userId.toString() === cadet._id.toString());
      const presentCount = userAtt.filter(r => r.status === 'present').length;
      const attPct = Math.round((presentCount / 5) * 100);
      
      const userRes = examResults.filter(r => r.userId.toString() === cadet._id.toString());
      const totalPts = userRes.reduce((acc, curr) => acc + curr.score, 0);

      await User.findByIdAndUpdate(cadet._id, {
        attendancePercentage: attPct,
        totalPoints: totalPts
      });
    }

    logger.info('📜 Creating Orders...');
    const order1 = new Order({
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

    const order2 = new Order({
      orderNumber: 'ORD-102',
      title: 'Special Briefing on Uniform Standards',
      content: 'Senior cadets are directed to conduct uniform inspection this weekend. Focus areas: boot polish, clean uniforms, and proper placement of badges. Report any deviations to Subedar Major.',
      priority: 'important',
      type: 'routine',
      targetRole: 'seniors',
      targetUnit: admin._id,
      createdBy: admin._id,
      createdAt: new Date(Date.now() - 3600000), // 1 hour ago
    });
    await Order.insertMany([order1, order2]);

    logger.info('📚 Creating Study Materials...');
    const mat1 = new StudyMaterial({
      title: 'Manual of Drill - Part 1',
      description: 'Essential parade drill instructions for Cadet/Senior Cadet ranks.',
      subject: 'drill',
      wing: 'all',
      type: 'pdf',
      fileUrl: 'https://ncc.gov.in/sites/default/files/Drill%20Manual.pdf',
      fileSize: 2048576,
      downloadCount: 12,
      content: 'This manual covers basic drill positions (Savdhaan, Vishram), marching commands, and salute movements.',
      tags: ['drill', 'manual', 'commands'],
      isActive: true,
      createdBy: admin._id,
    });

    const mat2 = new StudyMaterial({
      title: 'Weapon Training: .22 Deluxe Rifle',
      description: 'Comprehensive handbook on components, loading, and aiming of the .22 rifle.',
      subject: 'weapons',
      wing: 'all',
      type: 'pdf',
      fileUrl: 'https://ncc.gov.in/sites/default/files/Weapon%20Training.pdf',
      fileSize: 3145728,
      downloadCount: 45,
      content: 'Learn the technical specifications, stripping and assembling procedure, and range safety protocols for the .22 Deluxe Rifle.',
      tags: ['weapons', 'rifle', '.22', 'shooting'],
      isActive: true,
      createdBy: admin._id,
    });
    await StudyMaterial.insertMany([mat1, mat2]);

    logger.info('📖 Creating Lessons...');
    const lessons = [
      {
        subjectId: 'drill',
        title: 'Attention & Stand at Ease (Savdhaan & Vishram)',
        content: 'This lesson covers the very foundation of military drill. "Savdhaan" requires perfect heel contact, chest out, shoulders drawn back, and eyes staring straight ahead. "Vishram" permits moving the left foot outward by 12 inches, keeping hands behind the back with the right hand over the left.',
        order: 1,
        wing: 'all',
        estimatedMinutes: 10,
        isActive: true,
      },
      {
        subjectId: 'drill',
        title: 'Marching & Commands',
        content: 'Learn how to start marching with the left foot. The commander gives the command "Tej Chal" or "Quick March". Maintain a 30-inch step size and swing arms up to shoulder level.',
        order: 2,
        wing: 'all',
        estimatedMinutes: 12,
        isActive: true,
      },
      {
        subjectId: 'weapons',
        title: 'Introduction to .22 Deluxe Rifle',
        content: 'The .22 Deluxe Rifle is the standard weapon for cadet weapon training. Caliber: .22 inches. Length: 43 inches. Weight: 6.2 lbs. Magazine Capacity: 5 rounds. Muzzle Velocity: 1030 ft/sec. Effective Range: 25 yards.',
        order: 1,
        wing: 'all',
        estimatedMinutes: 15,
        isActive: true,
      },
      {
        subjectId: 'weapons',
        title: 'Stripping and Assembling',
        content: 'Before cleaning or inspection, the rifle must be stripped safely. Always check that the chamber is empty before starting. Remove the bolt, clean the barrel from breech to muzzle using a pull-through, and oil all moving parts lightly.',
        order: 2,
        wing: 'all',
        estimatedMinutes: 20,
        isActive: true,
      },
    ];
    await Lesson.insertMany(lessons);

    logger.info('❓ Creating Question Bank...');
    const questions = [
      { subject: 'drill', wing: 'all', difficulty: 'easy', question: 'What is the command for "Attention"?', options: ['Vishram', 'Savdhaan', 'Tej Chal', 'Dahine Mud'], correctAnswer: 1, explanation: '"Savdhaan" means Attention. The cadet stands erect with heels together.' },
      { subject: 'drill', wing: 'all', difficulty: 'easy', question: 'Which foot do you lead with when marching?', options: ['Right', 'Left', 'Either', 'Both'], correctAnswer: 1, explanation: 'Always start marching with the left foot.' },
      { subject: 'drill', wing: 'all', difficulty: 'medium', question: 'What is the standard step length in quick march?', options: ['24 inches', '27 inches', '30 inches', '33 inches'], correctAnswer: 2, explanation: 'Standard step in quick march is 30 inches.' },
      { subject: 'drill', wing: 'all', difficulty: 'medium', question: 'What does "Vishram" command mean?', options: ['Attention', 'Stand at Ease', 'Dismiss', 'Fall In'], correctAnswer: 1, explanation: '"Vishram" means Stand at Ease.' },
      { subject: 'drill', wing: 'all', difficulty: 'hard', question: 'How many types of salute are there in the Indian Army?', options: ['1', '2', '3', '4'], correctAnswer: 2, explanation: 'Three: Butt Salute, General Salute, and National Salute.' },
      { subject: 'weapons', wing: 'all', difficulty: 'easy', question: 'What caliber is the standard NCC training rifle?', options: ['.22', '.303', '.32', '.45'], correctAnswer: 0, explanation: 'The .22 Deluxe Rifle is the standard NCC training weapon.' },
      { subject: 'weapons', wing: 'all', difficulty: 'medium', question: 'What is the effective range of a .22 Deluxe Rifle?', options: ['10 yards', '15 yards', '25 yards', '50 yards'], correctAnswer: 2, explanation: 'The effective range is 25 yards for target practice.' },
      { subject: 'weapons', wing: 'all', difficulty: 'hard', question: 'What is the muzzle velocity of a .22 Deluxe Rifle?', options: ['800 ft/s', '1030 ft/s', '1200 ft/s', '1500 ft/s'], correctAnswer: 1, explanation: 'Muzzle velocity is approximately 1030 ft/sec.' },
      { subject: 'map_reading', wing: 'all', difficulty: 'easy', question: 'What does blue color represent on a map?', options: ['Forest', 'Water', 'Roads', 'Mountains'], correctAnswer: 1, explanation: 'Blue represents water features like rivers and lakes.' },
      { subject: 'map_reading', wing: 'all', difficulty: 'medium', question: 'How many Norths are there in map reading?', options: ['1', '2', '3', '4'], correctAnswer: 2, explanation: 'Three Norths: True North, Magnetic North, and Grid North.' },
      { subject: 'map_reading', wing: 'all', difficulty: 'hard', question: 'What is a contour interval?', options: ['Distance between two points', 'Height difference between contour lines', 'Width of a river', 'Angle of slope'], correctAnswer: 1, explanation: 'Contour interval is the vertical height difference between adjacent contour lines.' },
      { subject: 'first_aid', wing: 'all', difficulty: 'easy', question: 'What is the first step in treating a burn?', options: ['Apply ice', 'Cool with running water', 'Apply butter', 'Cover with cloth'], correctAnswer: 1, explanation: 'Cool the burn under running water for at least 10 minutes.' },
      { subject: 'first_aid', wing: 'all', difficulty: 'medium', question: 'What is CPR?', options: ['Cardiac Pulse Recovery', 'Cardiopulmonary Resuscitation', 'Central Pulse Rate', 'Chest Pressure Release'], correctAnswer: 1, explanation: 'CPR stands for Cardiopulmonary Resuscitation.' },
      { subject: 'national_integration', wing: 'all', difficulty: 'easy', question: 'When is Republic Day celebrated?', options: ['15 August', '26 January', '2 October', '14 November'], correctAnswer: 1, explanation: 'Republic Day is celebrated on 26 January every year.' },
      { subject: 'national_integration', wing: 'all', difficulty: 'medium', question: 'Who is the Supreme Commander of the Indian Armed Forces?', options: ['Prime Minister', 'President', 'Chief of Defence Staff', 'Defence Minister'], correctAnswer: 1, explanation: 'The President of India is the Supreme Commander.' },
    ];
    for (const q of questions) {
      await Question.create({ ...q, certificateLevel: 'all', createdBy: admin._id, isActive: true });
    }

    logger.info('💬 Creating Group Chats...');
    const allUserIds = [admin._id, seniorCadet._id, ...cadets.map(c => c._id)];
    const platoon1Ids = cadets.filter((_, i) => i % 2 === 0).map(c => c._id);
    const platoon2Ids = cadets.filter((_, i) => i % 2 !== 0).map(c => c._id);
    await Chat.insertMany([
      { name: 'Unit Broadcast', type: 'group', groupType: 'unit', participants: allUserIds, admins: [admin._id], createdBy: admin._id, lastMessage: 'Welcome to NCC Command!', lastMessageAt: new Date(), messages: [{ sender: admin._id, content: 'Welcome to NCC Command! Use this channel for important announcements.', type: 'text', isPinned: true, readBy: [], createdAt: new Date() }] },
      { name: 'Platoon 1 Group', type: 'group', groupType: 'platoon', participants: [admin._id, seniorCadet._id, ...platoon1Ids], admins: [admin._id, seniorCadet._id], createdBy: admin._id, lastMessage: 'Sunday parade at 0700 hrs', lastMessageAt: new Date() },
      { name: 'Platoon 2 Group', type: 'group', groupType: 'platoon', participants: [admin._id, ...platoon2Ids], admins: [admin._id], createdBy: admin._id, lastMessage: 'PT session tomorrow', lastMessageAt: new Date(Date.now() - 3600000) },
    ]);

    logger.info('📝 Creating Sample Leave Forms...');
    await LeaveForm.insertMany([
      { userId: cadets[0]._id, formType: 'leave', dateFrom: new Date(Date.now() + 86400000 * 3), dateTo: new Date(Date.now() + 86400000 * 5), reason: 'Family function at hometown', reasonType: 'family', contactDuringLeave: '9000000001', status: 'pending' },
      { userId: cadets[1]._id, formType: 'leave', dateFrom: new Date(Date.now() + 86400000), dateTo: new Date(Date.now() + 86400000 * 2), reason: 'Medical appointment', reasonType: 'medical', status: 'senior_approved', seniorReviewedBy: seniorCadet._id, seniorReviewedAt: new Date() },
    ]);

    logger.info('✅ Database seeded successfully!');
    logger.info('🧪 TEST CREDENTIALS AVAILABLE:');
    logger.info('  - PI Staff (Unit Admin): MH/PI/001 | Pass: password');
    logger.info('  - Senior Cadet: MH/SD/21/000001 | Pass: password');
    logger.info('  - Normal Cadet: MH/SD/23/001001 | Pass: password');
  } catch (error) {
    logger.error('❌ Seeding failed:', error);
  }
};
