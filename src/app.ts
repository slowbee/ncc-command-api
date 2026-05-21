import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import http from 'http';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import path from 'path';
import { connectDB } from './config/database';
import { logger } from './utils/logger';
import { setupSocketIO } from './socket/index';
import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import orderRoutes from './routes/order.routes';
import materialRoutes from './routes/material.routes';
import eventRoutes from './routes/event.routes';
import notificationRoutes from './routes/notification.routes';
import attendanceRoutes from './routes/attendance.routes';
import examRoutes from './routes/exam.routes';
import questionRoutes from './routes/question.routes';
import chatRoutes from './routes/chat.routes';
import leaveRoutes from './routes/leave.routes';
import achievementRoutes from './routes/achievement.routes';
import fileRoutes from './routes/file.routes';

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Create HTTP server for Socket.IO
const httpServer = http.createServer(app);

// ─── MIDDLEWARE ─────────────────────────────────────────────
// Security
app.use(helmet());
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? ['https://ncccommand.app']
    : function (origin, callback) {
        callback(null, true);
      },
  credentials: true,
}));
app.use(mongoSanitize());

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '200'),
  message: { success: false, error: 'Too many requests. Please try again later.' },
});
app.use('/api/', limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static file serving for uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ─── ROUTES ─────────────────────────────────────────────────
app.get('/api/v1/health', (_req, res) => {
  res.json({
    success: true,
    message: 'NCC Command API is running',
    version: '2.0.0',
    environment: process.env.NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/materials', materialRoutes);
app.use('/api/v1/events', eventRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/attendance', attendanceRoutes);
app.use('/api/v1/exams', examRoutes);
// L3 routes
app.use('/api/v1/questions', questionRoutes);
app.use('/api/v1/chats', chatRoutes);
app.use('/api/v1/forms', leaveRoutes);
app.use('/api/v1/achievements', achievementRoutes);
app.use('/api/v1/files', fileRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ success: false, error: 'Route not found' });
});

// Global error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

// ─── START SERVER ───────────────────────────────────────────
const startServer = async () => {
  try {
    await connectDB();

    // Setup Socket.IO
    const io = setupSocketIO(httpServer);
    // Make io available to routes via app.locals
    app.set('io', io);

    httpServer.listen(PORT, () => {
      logger.info(`🚀 NCC Command API running on port ${PORT}`);
      logger.info(`📡 Environment: ${process.env.NODE_ENV}`);
      logger.info(`🔌 Socket.IO enabled`);
      logger.info(`🔗 Health check: http://localhost:${PORT}/api/v1/health`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

export default app;
