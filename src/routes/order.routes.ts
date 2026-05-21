import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { Order } from '../models/Order.model';

const router = Router();

// Get orders (paginated, filtered by role)
router.get('/', authenticate, async (req, res) => {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 20;
    const skip = (page - 1) * limit;

    const filter: any = { isActive: true };
    // Filter based on user role
    if (req.user?.role === 'cadet') {
      filter.targetRole = { $in: ['all', 'cadets'] };
    } else if (req.user?.role === 'senior_cadet') {
      filter.targetRole = { $in: ['all', 'seniors', 'cadets'] };
    }

    const orders = await Order.find(filter)
      .populate('createdBy', 'name rank role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const total = await Order.countDocuments(filter);

    // Add isAcknowledged flag for current user
    const enriched = orders.map(o => {
      const obj = o.toObject();
      (obj as any).isAcknowledged = o.acknowledgements.some(a => a.user.toString() === req.user?.userId);
      return obj;
    });

    ApiResponse.success(res, {
      orders: enriched,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get order history (expired/acknowledged)
router.get('/history', authenticate, async (req, res) => {
  try {
    const orders = await Order.find({
      $or: [{ isActive: false }, { expiresAt: { $lt: new Date() } }],
    })
      .populate('createdBy', 'name rank role')
      .sort({ createdAt: -1 })
      .limit(50);
    ApiResponse.success(res, orders);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get order detail
router.get('/:id', authenticate, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('createdBy', 'name rank role')
      .populate('acknowledgements.user', 'name rank serviceNumber');
    if (!order) { ApiResponse.notFound(res, 'Order not found'); return; }

    // Auto-acknowledge (read receipt) when user opens detail
    const alreadyAcked = order.acknowledgements.some(a => a.user && (a.user as any)._id?.toString() === req.user?.userId);
    if (!alreadyAcked) {
      order.acknowledgements.push({ user: req.user?.userId as any, acknowledgedAt: new Date() });
      await order.save();
      // Award points for prompt acknowledgement
      const { User } = await import('../models/User.model');
      await User.findByIdAndUpdate(req.user?.userId, { $inc: { totalPoints: 2 } });
    }

    ApiResponse.success(res, order);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Create order (Unit & Senior only)
router.post('/', authenticate, authorize('unit', 'senior_cadet'), async (req, res) => {
  try {
    const { title, content, type, priority, targetRole, targetPlatoon, expiresAt } = req.body;

    // Chain of command enforcement: seniors can only target cadets
    if (req.user?.role === 'senior_cadet' && targetRole === 'seniors') {
      ApiResponse.forbidden(res, 'Senior cadets cannot issue orders to other seniors'); return;
    }

    // Auto-generate order number
    const count = await Order.countDocuments();
    const orderNumber = `NCC-MH/${new Date().getFullYear()}/${String(count + 1).padStart(4, '0')}`;

    const order = new Order({
      orderNumber, title, content, type: type || 'routine', priority: priority || 'routine',
      createdBy: req.user?.userId,
      targetRole: targetRole || 'all',
      targetUnit: req.user?.userId,
      targetPlatoon: targetPlatoon || '',
      expiresAt: expiresAt || undefined,
    });

    await order.save();
    await order.populate('createdBy', 'name rank role');

    // Emit via Socket.IO
    const io = req.app.get('io');
    if (io) {
      if (targetRole === 'all') io.to('all_users').emit('new_order', order);
      else if (targetRole === 'seniors') io.to('role_senior_cadet').emit('new_order', order);
      else io.to('role_cadet').emit('new_order', order);
    }

    ApiResponse.created(res, order, 'Order created');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Acknowledge order
router.patch('/:id/acknowledge', authenticate, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) { ApiResponse.notFound(res, 'Order not found'); return; }

    const alreadyAcked = order.acknowledgements.some(a => a.user.toString() === req.user?.userId);
    if (alreadyAcked) { ApiResponse.badRequest(res, 'Already acknowledged'); return; }

    order.acknowledgements.push({ user: req.user?.userId as any, acknowledgedAt: new Date() });
    await order.save();

    // Award 2 points for acknowledging
    const { User } = await import('../models/User.model');
    await User.findByIdAndUpdate(req.user?.userId, { $inc: { totalPoints: 2 } });

    ApiResponse.success(res, order, 'Order acknowledged');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Delete order (Unit only)
router.delete('/:id', authenticate, authorize('unit'), async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) { ApiResponse.notFound(res, 'Order not found'); return; }
    order.isActive = false;
    await order.save();
    ApiResponse.success(res, null, 'Order deleted');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
