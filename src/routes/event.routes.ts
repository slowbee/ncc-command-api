import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { Event } from '../models/Event.model';

const router = Router();

// Get events with optional filters
router.get('/', authenticate, async (req, res) => {
  try {
    const { month, year, wing, type, page = '1', limit = '50' } = req.query;
    const query: any = { isActive: true };

    if (month && year) {
      const m = parseInt(month as string) - 1;
      const y = parseInt(year as string);
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0, 23, 59, 59);
      query.date = { $gte: start, $lte: end };
    }

    if (wing && wing !== 'all') query.wing = { $in: [wing, 'all'] };
    if (type) query.type = type;

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);

    const [events, total] = await Promise.all([
      Event.find(query)
        .populate('createdBy', 'name rank')
        .sort({ date: 1 })
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum),
      Event.countDocuments(query),
    ]);

    ApiResponse.success(res, {
      events,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get single event
router.get('/:id', authenticate, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id).populate('createdBy', 'name rank');
    if (!event) { ApiResponse.notFound(res, 'Event not found'); return; }
    ApiResponse.success(res, event);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Create event (unit/senior only)
router.post('/', authenticate, authorize('unit', 'senior_cadet'), async (req, res) => {
  try {
    const event = new Event({ ...req.body, createdBy: req.user?.userId });
    await event.save();
    await event.populate('createdBy', 'name rank');
    ApiResponse.created(res, event, 'Event created');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// RSVP / attend event
router.patch('/:id/attend', authenticate, async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) { ApiResponse.notFound(res, 'Event not found'); return; }

    const userId = req.user?.userId;
    const alreadyAttending = event.attendees.some((a) => a.toString() === userId);
    if (alreadyAttending) {
      ApiResponse.badRequest(res, 'Already registered for this event');
      return;
    }

    event.attendees.push(userId as any);
    await event.save();

    ApiResponse.success(res, event, 'Registered for event');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
