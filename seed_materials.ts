import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { connectDB } from './src/config/database';
import { StudyMaterial } from './src/models/StudyMaterial.model';
import { Lesson } from './src/models/Lesson.model';
import { User } from './src/models/User.model';

dotenv.config();

const seedMaterials = async () => {
  try {
    if (mongoose.connection.readyState === 0) {
      await connectDB();
    }

    console.log('🧹 Clearing existing study materials & lessons...');
    await StudyMaterial.deleteMany({});
    await Lesson.deleteMany({});

    const admin = await User.findOne({ role: 'unit' });
    const adminId = admin ? admin._id : new mongoose.Types.ObjectId();

    console.log('📚 Creating PDF Study Materials...');
    const pdfs = [
      new StudyMaterial({
        title: 'NCC Handbook Vol 1',
        description: 'Complete guide for first-year cadets covering basic drill, weapon training, and national integration.',
        subject: 'General NCC',
        wing: 'all',
        type: 'pdf',
        fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        fileSize: 2048576, // 2MB
        uploadedBy: adminId,
        downloads: 145
      }),
      new StudyMaterial({
        title: 'Map Reading & Field Craft',
        description: 'Detailed instructions on map reading, compass usage, and field signals.',
        subject: 'Field Craft',
        wing: 'army',
        type: 'pdf',
        fileUrl: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        fileSize: 5242880, // 5MB
        uploadedBy: adminId,
        downloads: 89
      })
    ];
    await StudyMaterial.insertMany(pdfs);

    console.log('📖 Creating Text-based Study Subjects & Lessons...');
    const subject1 = new StudyMaterial({
      title: 'Weapon Training Basics',
      description: 'Learn the fundamentals of handling the 0.22 Deluxe Rifle.',
      subject: 'Weapon Training',
      wing: 'army',
      type: 'text',
      uploadedBy: adminId,
    });
    await subject1.save();

    const lessons = [
      new Lesson({
        subjectId: subject1._id,
        title: 'Parts of 0.22 Rifle',
        content: '# The 0.22 Deluxe Rifle\n\nThe 0.22 Deluxe Rifle is the basic weapon used for training NCC cadets.\n\n## Main Parts\n*   **Butt**: Made of wood, rests against the shoulder.\n*   **Trigger**: Used to fire the weapon.\n*   **Bolt**: Used to load and eject rounds.\n*   **Barrel**: The metal tube the bullet travels through.\n\nAlways ensure the weapon is empty before handling!',
        order: 1,
        wing: 'army',
        estimatedMinutes: 10,
        createdBy: adminId
      }),
      new Lesson({
        subjectId: subject1._id,
        title: 'Cleaning and Maintenance',
        content: '# Maintenance\n\nCleaning is essential for the proper functioning of the rifle.\n\n## Steps\n1.  **Clear the weapon**: Remove the bolt and ensure the chamber is empty.\n2.  **Pull through**: Use a pull-through with a clean patch from breech to muzzle.\n3.  **Oil**: Apply a light coat of oil to prevent rust.',
        order: 2,
        wing: 'army',
        estimatedMinutes: 15,
        createdBy: adminId
      })
    ];
    await Lesson.insertMany(lessons);

    console.log('✅ Study Materials & Lessons seeded successfully!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
};

seedMaterials();
