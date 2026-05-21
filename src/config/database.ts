import mongoose from 'mongoose';
import { logger } from '../utils/logger';
import { seedDatabaseIfEmpty } from '../utils/seeder';

let gridfsBucket: mongoose.mongo.GridFSBucket;

export const connectDB = async (): Promise<void> => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/ncc-command';
    await mongoose.connect(uri);
    logger.info('✅ MongoDB connected successfully to Atlas');
    
    // Initialize GridFSBucket
    gridfsBucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db!, {
      bucketName: 'uploads'
    });
    logger.info('✅ GridFSBucket initialized successfully');

    // Automatically seed database if it's empty
    await seedDatabaseIfEmpty();
    
    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });
  } catch (error) {
    logger.error('❌ MongoDB connection failed:', error);
    throw error;
  }
};

export { gridfsBucket };
