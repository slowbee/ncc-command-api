import { Server as SocketServer } from 'socket.io';
import { Server as HttpServer } from 'http';
import { logger } from '../utils/logger';

export function setupSocketIO(httpServer: HttpServer) {
  const io = new SocketServer(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
  });

  io.on('connection', (socket) => {
    logger.info(`🔌 Socket connected: ${socket.id}`);

    // Join user to their role-based rooms
    socket.on('join_rooms', (data: { userId: string; role: string; wing: string }) => {
      socket.join(`user_${data.userId}`);
      socket.join(`role_${data.role}`);
      socket.join(`wing_${data.wing}`);
      socket.join('all_users');
      logger.debug(`User ${data.userId} joined rooms`);
    });

    // Chat: join a specific chat room
    socket.on('join_chat', (chatId: string) => {
      socket.join(`chat_${chatId}`);
    });

    // Chat: send message
    socket.on('send_message', (data: { chatId: string; message: any }) => {
      socket.to(`chat_${data.chatId}`).emit('new_message', data.message);
    });

    // Chat: typing indicator
    socket.on('typing', (data: { chatId: string; userId: string; name: string; isTyping: boolean }) => {
      socket.to(`chat_${data.chatId}`).emit('user_typing', {
        userId: data.userId,
        name: data.name,
        isTyping: data.isTyping,
      });
    });

    // Chat: message read
    socket.on('message_read', (data: { chatId: string; messageId: string; userId: string }) => {
      socket.to(`chat_${data.chatId}`).emit('message_read_by', {
        messageId: data.messageId,
        userId: data.userId,
      });
    });

    // Attendance: join session room
    socket.on('join_attendance', (sessionId: string) => {
      socket.join(`attendance_${sessionId}`);
    });

    socket.on('disconnect', () => {
      logger.debug(`🔌 Socket disconnected: ${socket.id}`);
    });
  });

  return io;
}
