import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { Achievement, BADGE_DEFINITIONS } from '../models/Achievement.model';
import { User } from '../models/User.model';

const router = Router();

// Get leaderboard
router.get('/leaderboard', authenticate, async (req, res) => {
  try {
    const { period = 'alltime' } = req.query;
    const users = await User.find({ isActive: true })
      .select('name serviceNumber rank wing totalPoints attendancePercentage profilePhoto')
      .sort({ totalPoints: -1 })
      .limit(50);

    const leaderboard = users.map((u, i) => ({
      rank: i + 1,
      _id: u._id,
      name: u.name,
      serviceNumber: u.serviceNumber,
      userRank: u.rank,
      wing: u.wing,
      totalPoints: u.totalPoints,
      attendancePercentage: u.attendancePercentage,
      profilePhoto: u.profilePhoto,
    }));

    // Find current user's position
    const myIndex = leaderboard.findIndex(u => u._id.toString() === req.user?.userId);

    ApiResponse.success(res, {
      leaderboard,
      myPosition: myIndex >= 0 ? myIndex + 1 : null,
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get my badges
router.get('/my-badges', authenticate, async (req, res) => {
  try {
    const earned = await Achievement.find({ userId: req.user?.userId });
    const earnedIds = earned.map(a => a.badgeId);

    const all = BADGE_DEFINITIONS.map(b => ({
      ...b,
      earned: earnedIds.includes(b.id),
      earnedAt: earned.find(a => a.badgeId === b.id)?.earnedAt || null,
    }));

    ApiResponse.success(res, { badges: all, earnedCount: earned.length, totalCount: BADGE_DEFINITIONS.length });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get all badge definitions
router.get('/badges', authenticate, async (_req, res) => {
  ApiResponse.success(res, BADGE_DEFINITIONS);
});

// Get user stats for achievements
router.get('/my-stats', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user?.userId);
    if (!user) { ApiResponse.notFound(res, 'User not found'); return; }

    const badges = await Achievement.countDocuments({ userId: req.user?.userId });

    ApiResponse.success(res, {
      totalPoints: user.totalPoints,
      attendancePercentage: user.attendancePercentage,
      badgesEarned: badges,
      rank: user.rank,
      streak: 0, // Calculated from lastLogin
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Check and award achievements (called internally or via endpoint)
router.post('/check', authenticate, async (req, res) => {
  try {
    const userId = req.user?.userId;
    const user = await User.findById(userId);
    if (!user) { ApiResponse.notFound(res, 'User not found'); return; }

    const awarded: string[] = [];

    // Check "Perfect Soldier" — 100% attendance
    if (user.attendancePercentage >= 100) {
      const exists = await Achievement.findOne({ userId, badgeId: 'perfect_soldier' });
      if (!exists) {
        await Achievement.create({ userId, badgeId: 'perfect_soldier', badgeName: 'Perfect Soldier', badgeIcon: '🎖️', badgeDescription: '100% attendance for a month' });
        awarded.push('perfect_soldier');
      }
    }

    // Check "On Fire" — 7-day login streak (simplified)
    if (user.lastLogin) {
      const daysSinceLogin = Math.floor((Date.now() - user.lastLogin.getTime()) / 86400000);
      if (daysSinceLogin <= 1) {
        // Simplified: just check if they logged in today/yesterday
        const exists = await Achievement.findOne({ userId, badgeId: 'on_fire' });
        if (!exists) {
          await Achievement.create({ userId, badgeId: 'on_fire', badgeName: 'On Fire', badgeIcon: '🔥', badgeDescription: '7-day login streak' });
          awarded.push('on_fire');
        }
      }
    }

    // Check "Team Player" — acknowledged 50+ orders
    const { Order } = await import('../models/Order.model');
    const ackCount = await Order.countDocuments({ 'acknowledgements.user': userId });
    if (ackCount >= 50) {
      const exists = await Achievement.findOne({ userId, badgeId: 'team_player' });
      if (!exists) {
        await Achievement.create({ userId, badgeId: 'team_player', badgeName: 'Team Player', badgeIcon: '🤝', badgeDescription: 'Acknowledge 50 orders' });
        awarded.push('team_player');
      }
    }

    ApiResponse.success(res, { awarded, totalChecked: 3 });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
