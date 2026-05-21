import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { Question } from '../models/Question.model';
import { ExamResult } from '../models/ExamResult.model';

const router = Router();

// Get questions (practice mode) — filter by subject, difficulty, wing
router.get('/', authenticate, async (req, res) => {
  try {
    const { subject, difficulty, wing, count = '10' } = req.query;
    const filter: any = { isActive: true };
    if (subject) filter.subject = subject;
    if (difficulty) filter.difficulty = difficulty;
    if (wing && wing !== 'all') filter.wing = { $in: [wing, 'all'] };

    const limit = Math.min(parseInt(count as string) || 10, 50);
    const questions = await Question.aggregate([
      { $match: filter },
      { $sample: { size: limit } },
    ]);

    ApiResponse.success(res, questions);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get available subjects for question bank
router.get('/subjects', authenticate, async (_req, res) => {
  try {
    const subjects = await Question.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$subject', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    ApiResponse.success(res, subjects.map(s => ({ subject: s._id, count: s.count })));
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Submit practice/mock exam answers
router.post('/submit', authenticate, async (req, res) => {
  try {
    const { examType, answers, timeTaken } = req.body;
    // answers: [{ questionId, selectedAnswer }]

    let score = 0;
    let totalPoints = 0;
    const details: any[] = [];

    for (const ans of answers) {
      const q = await Question.findById(ans.questionId);
      if (!q) continue;
      const isCorrect = q.correctAnswer === ans.selectedAnswer;
      if (isCorrect) score += 1;
      totalPoints += 1;
      details.push({
        questionId: q._id,
        question: q.question,
        selectedAnswer: ans.selectedAnswer,
        correctAnswer: q.correctAnswer,
        isCorrect,
        explanation: q.explanation,
      });
    }

    const percentage = totalPoints > 0 ? Math.round((score / totalPoints) * 100) : 0;

    // Award points
    const { User } = await import('../models/User.model');
    let pointsEarned = 5; // base for completing exam
    if (percentage >= 90) pointsEarned += 20;
    else if (percentage === 100) pointsEarned += 30;
    await User.findByIdAndUpdate(req.user?.userId, { $inc: { totalPoints: pointsEarned } });

    ApiResponse.success(res, {
      examType,
      score,
      totalPoints,
      percentage,
      timeTaken,
      pointsEarned,
      details,
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get exam analytics per subject
router.get('/analytics', authenticate, async (req, res) => {
  try {
    const results = await ExamResult.find({ userId: req.user?.userId })
      .populate('examId', 'title wing');

    const bySubject: Record<string, { attempts: number; avgScore: number; bestScore: number }> = {};
    for (const r of results) {
      const title = (r.examId as any)?.title || 'Unknown';
      if (!bySubject[title]) bySubject[title] = { attempts: 0, avgScore: 0, bestScore: 0 };
      bySubject[title].attempts++;
      bySubject[title].avgScore += r.score;
      bySubject[title].bestScore = Math.max(bySubject[title].bestScore, r.score);
    }
    for (const key of Object.keys(bySubject)) {
      bySubject[key].avgScore = Math.round(bySubject[key].avgScore / bySubject[key].attempts);
    }

    ApiResponse.success(res, bySubject);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Add questions (Unit/Senior only)
router.post('/', authenticate, authorize('unit', 'senior_cadet'), async (req, res) => {
  try {
    const { subject, wing, difficulty, question, options, correctAnswer, explanation, certificateLevel } = req.body;
    const q = new Question({
      subject, wing, difficulty, question, options, correctAnswer, explanation, certificateLevel,
      createdBy: req.user?.userId,
    });
    await q.save();
    ApiResponse.created(res, q, 'Question added');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
