import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { Notification } from '../models/Notification.model';

const router = Router();

// Get notifications for current user
router.get('/', authenticate, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const [notifications, total] = await Promise.all([
      Notification.find({ userId: req.user?.userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Notification.countDocuments({ userId: req.user?.userId }),
    ]);

    ApiResponse.success(res, {
      notifications,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get unread count
router.get('/unread-count', authenticate, async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      userId: req.user?.userId,
      isRead: false,
    });
    ApiResponse.success(res, { count });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Mark single notification as read
router.patch('/:id/read', authenticate, async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user?.userId },
      { isRead: true },
      { new: true }
    );
    if (!notification) { ApiResponse.notFound(res, 'Notification not found'); return; }
    ApiResponse.success(res, notification);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Mark all notifications as read
router.patch('/read-all', authenticate, async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user?.userId, isRead: false },
      { isRead: true }
    );
    ApiResponse.success(res, null, 'All notifications marked as read');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
