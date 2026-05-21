import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { StudyMaterial } from '../models/StudyMaterial.model';
import { Lesson } from '../models/Lesson.model';
import { Progress } from '../models/Progress.model';
import { uploadPdf } from '../middleware/upload';
import { gridfsBucket } from '../config/database';
import path from 'path';

const router = Router();

// Get all materials with filters
router.get('/', authenticate, async (req, res) => {
  try {
    const { subject, wing, type, search, page = '1', limit = '20' } = req.query;
    const query: any = { isActive: true };

    if (subject) query.subject = subject;
    if (wing && wing !== 'all') query.wing = { $in: [wing, 'all'] };
    if (type) query.type = type;
    if (search) query.title = { $regex: search, $options: 'i' };

    const pageNum = parseInt(page as string);
    const limitNum = parseInt(limit as string);
    const skip = (pageNum - 1) * limitNum;

    const [materials, total] = await Promise.all([
      StudyMaterial.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      StudyMaterial.countDocuments(query),
    ]);

    ApiResponse.success(res, {
      materials,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get single material
router.get('/:id', authenticate, async (req, res) => {
  try {
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) { ApiResponse.notFound(res, 'Material not found'); return; }
    ApiResponse.success(res, material);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Track download
router.patch('/:id/download', authenticate, async (req, res) => {
  try {
    const material = await StudyMaterial.findByIdAndUpdate(
      req.params.id,
      { $inc: { downloadCount: 1 } },
      { new: true }
    );
    if (!material) { ApiResponse.notFound(res, 'Material not found'); return; }
    ApiResponse.success(res, material);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Create material (unit only)
router.post('/', authenticate, authorize('unit'), uploadPdf.single('file'), async (req, res) => {
  try {
    let fileUrl = req.body.fileUrl || '';

    if (req.file) {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const filename = `pdf-${uniqueSuffix}${path.extname(req.file.originalname)}`;
      
      const uploadStream = gridfsBucket.openUploadStream(filename, {
        contentType: req.file.mimetype,
      });
      
      uploadStream.end(req.file.buffer);
      
      await new Promise<void>((resolve, reject) => {
        uploadStream.on('finish', () => resolve());
        uploadStream.on('error', reject);
      });
      
      fileUrl = `/api/v1/files/${filename}`;
    }

    const material = new StudyMaterial({ 
      ...req.body, 
      fileUrl,
      createdBy: req.user?.userId 
    });
    await material.save();
    ApiResponse.created(res, material, 'Material created');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Delete material (unit only)
router.delete('/:id', authenticate, authorize('unit'), async (req, res) => {
  try {
    const material = await StudyMaterial.findByIdAndDelete(req.params.id);
    if (!material) { ApiResponse.notFound(res, 'Material not found'); return; }
    ApiResponse.success(res, null, 'Material deleted successfully');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// ─── LESSONS ────────────────────────────────────────────────

// Get lessons for a subject
router.get('/subjects/:subjectId/lessons', authenticate, async (req, res) => {
  try {
    const lessons = await Lesson.find({ subjectId: req.params.subjectId, isActive: true }).sort({ order: 1 });
    ApiResponse.success(res, lessons);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get single lesson
router.get('/lessons/:id', authenticate, async (req, res) => {
  try {
    const lesson = await Lesson.findById(req.params.id);
    if (!lesson) { ApiResponse.notFound(res, 'Lesson not found'); return; }
    ApiResponse.success(res, lesson);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Complete a lesson
router.post('/lessons/:id/complete', authenticate, async (req, res) => {
  try {
    const lesson = await Lesson.findById(req.params.id);
    if (!lesson) { ApiResponse.notFound(res, 'Lesson not found'); return; }

    const progress = await Progress.findOneAndUpdate(
      { userId: req.user?.userId, lessonId: lesson._id },
      {
        userId: req.user?.userId,
        lessonId: lesson._id,
        subjectId: lesson.subjectId,
        completedAt: new Date(),
        timeSpent: req.body.timeSpent || 0,
      },
      { upsert: true, new: true }
    );

    ApiResponse.success(res, progress, 'Lesson marked as complete');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Get progress for all subjects
router.get('/progress', authenticate, async (req, res) => {
  try {
    const progress = await Progress.aggregate([
      { $match: { userId: req.user?.userId } },
      { $group: { _id: '$subjectId', completedLessons: { $sum: 1 } } },
    ]);

    // Get total lessons per subject
    const subjectTotals = await Lesson.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$subjectId', totalLessons: { $sum: 1 } } },
    ]);

    const result = subjectTotals.map((st) => ({
      subjectId: st._id,
      totalLessons: st.totalLessons,
      completedLessons: progress.find((p) => p._id === st._id)?.completedLessons || 0,
    }));

    ApiResponse.success(res, result);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
