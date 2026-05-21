import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { Chat } from '../models/Chat.model';

const router = Router();

// Get user's chats
router.get('/', authenticate, async (req, res) => {
  try {
    const chats = await Chat.find({
      participants: req.user?.userId,
      isActive: true,
    })
      .populate('participants', 'name rank role wing profilePhoto')
      .populate('admins', 'name rank')
      .select('-messages')
      .sort({ lastMessageAt: -1 });

    ApiResponse.success(res, chats);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get messages for a chat (paginated)
router.get('/:id/messages', authenticate, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 30;

    const chat = await Chat.findById(req.params.id)
      .populate('messages.sender', 'name rank role profilePhoto');

    if (!chat) { ApiResponse.notFound(res, 'Chat not found'); return; }

    // Check user is participant
    const isParticipant = chat.participants.some(p => p.toString() === req.user?.userId);
    if (!isParticipant) { ApiResponse.forbidden(res, 'Not a participant'); return; }

    // Paginate messages (newest first, then reverse for chat order)
    const total = chat.messages.length;
    const start = Math.max(0, total - (page * limit));
    const end = total - ((page - 1) * limit);
    const messages = chat.messages.slice(Math.max(start, 0), end);

    ApiResponse.success(res, {
      messages,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Send message (REST fallback — primary is Socket.IO)
router.post('/:id/messages', authenticate, async (req, res) => {
  try {
    const { content, type = 'text', replyTo } = req.body;
    const chat = await Chat.findById(req.params.id);
    if (!chat) { ApiResponse.notFound(res, 'Chat not found'); return; }

    const isParticipant = chat.participants.some(p => p.toString() === req.user?.userId);
    if (!isParticipant) { ApiResponse.forbidden(res, 'Not a participant'); return; }

    const message = {
      sender: req.user?.userId as any,
      content,
      type,
      replyTo: replyTo || null,
      isPinned: false,
      readBy: [{ user: req.user?.userId as any, readAt: new Date() }],
      createdAt: new Date(),
    };

    chat.messages.push(message as any);
    chat.lastMessage = content.substring(0, 100);
    chat.lastMessageAt = new Date();
    await chat.save();

    ApiResponse.created(res, message, 'Message sent');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Pin/unpin message
router.patch('/:id/pin/:messageId', authenticate, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);
    if (!chat) { ApiResponse.notFound(res, 'Chat not found'); return; }

    const msg = (chat.messages as any).id(req.params.messageId);
    if (!msg) { ApiResponse.notFound(res, 'Message not found'); return; }

    msg.isPinned = !msg.isPinned;
    await chat.save();
    ApiResponse.success(res, msg, msg.isPinned ? 'Pinned' : 'Unpinned');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Create group chat (Unit/Senior)
router.post('/', authenticate, async (req, res) => {
  try {
    const { name, groupType, participantIds } = req.body;
    const chat = new Chat({
      name,
      type: 'group',
      groupType: groupType || 'custom',
      participants: [...(participantIds || []), req.user?.userId],
      admins: [req.user?.userId],
      createdBy: req.user?.userId,
    });
    await chat.save();
    ApiResponse.created(res, chat, 'Chat created');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
