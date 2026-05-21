import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { AttendanceSession } from '../models/AttendanceSession.model';
import { Attendance } from '../models/Attendance.model';
import crypto from 'crypto';

const router = Router();

const QR_SECRET = process.env.JWT_ACCESS_SECRET || 'ncc-qr-secret';

// Haversine distance (meters)
function getDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Generate QR code for attendance session (Unit/Senior only)
router.post('/generate-qr', authenticate, authorize('unit', 'senior_cadet'), async (req, res) => {
  try {
    const { sessionType, location, expiresIn = 15 } = req.body; // expiresIn in minutes

    const qrSecret = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + expiresIn * 60000);

    const session = new AttendanceSession({
      sessionType,
      location: location || { lat: 18.52, lng: 73.85 },
      radius: req.body.radius || 100,
      expiresAt,
      createdBy: req.user?.userId,
      qrSecret,
    });
    await session.save();

    // Create signed JWT for QR payload
    const qrPayload = {
      sessionId: session._id,
      sessionType,
      location: session.location,
      radius: session.radius,
      secret: qrSecret,
    };
    const qrToken = jwt.sign(qrPayload, QR_SECRET, { expiresIn: expiresIn * 60 });

    ApiResponse.created(res, {
      sessionId: session._id,
      qrToken,
      expiresAt,
      liveCount: 0,
    }, 'QR generated');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Mark attendance by scanning QR
router.post('/mark', authenticate, async (req, res) => {
  try {
    const { qrToken, userLocation } = req.body;

    // Verify QR JWT
    let decoded: any;
    try {
      decoded = jwt.verify(qrToken, QR_SECRET);
    } catch {
      ApiResponse.badRequest(res, 'Invalid or expired QR code'); return;
    }

    const session = await AttendanceSession.findById(decoded.sessionId);
    if (!session || !session.isActive) { ApiResponse.badRequest(res, 'Session not found or inactive'); return; }
    if (new Date() > session.expiresAt) { ApiResponse.badRequest(res, 'QR code has expired'); return; }
    if (session.qrSecret !== decoded.secret) { ApiResponse.badRequest(res, 'Invalid QR code'); return; }

    // Check duplicate
    const already = session.markedUsers.some(m => m.user.toString() === req.user?.userId);
    if (already) { ApiResponse.badRequest(res, 'Already marked attendance'); return; }

    // GPS verification
    if (userLocation && session.location) {
      const dist = getDistance(session.location.lat, session.location.lng, userLocation.lat, userLocation.lng);
      if (dist > session.radius) {
        ApiResponse.badRequest(res, `Too far from location (${Math.round(dist)}m away, max ${session.radius}m)`); return;
      }
    }

    session.markedUsers.push({
      user: req.user?.userId as any,
      markedAt: new Date(),
      deviceLocation: userLocation || { lat: 0, lng: 0 },
    });
    await session.save();

    // Also create a record in the Attendance collection
    await Attendance.create({
      userId: req.user?.userId,
      eventId: session._id,
      status: 'present',
      markedBy: req.user?.userId,
      date: new Date(),
    });

    // Award points
    const { User } = await import('../models/User.model');
    await User.findByIdAndUpdate(req.user?.userId, { $inc: { totalPoints: 10 } });

    ApiResponse.success(res, {
      status: 'present',
      liveCount: session.markedUsers.length,
    }, 'Attendance marked!');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get live attendance count for a session
router.get('/live/:sessionId', authenticate, async (req, res) => {
  try {
    const session = await AttendanceSession.findById(req.params.sessionId)
      .populate('markedUsers.user', 'name serviceNumber rank');
    if (!session) { ApiResponse.notFound(res, 'Session not found'); return; }

    ApiResponse.success(res, {
      sessionId: session._id,
      sessionType: session.sessionType,
      totalMarked: session.markedUsers.length,
      expiresAt: session.expiresAt,
      isActive: session.isActive && new Date() < session.expiresAt,
      users: session.markedUsers,
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get attendance report for user
router.get('/report', authenticate, async (req, res) => {
  try {
    const userId = req.query.userId || req.user?.userId;
    const records = await Attendance.find({ userId })
      .populate('eventId', 'title type date')
      .sort({ date: -1 });

    const total = records.length;
    const present = records.filter(r => r.status === 'present').length;
    const percentage = total > 0 ? Math.round((present / total) * 100) : 0;

    ApiResponse.success(res, { records, total, present, percentage });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
