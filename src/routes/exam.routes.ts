import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { Exam } from '../models/Exam.model';
import { ExamResult } from '../models/ExamResult.model';
import { User } from '../models/User.model';
import { uploadPdf } from '../middleware/upload';
import { gridfsBucket } from '../config/database';
import path from 'path';

const router = Router();

// Get available exams for cadet
router.get('/', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user?.userId);
    const query = { isActive: true, wing: { $in: [user?.wing, 'all'] } };
    
    const exams = await Exam.find(query).select('-questions.correctOptionIndex');
    
    // Get user's completed exams
    const results = await ExamResult.find({ userId: req.user?.userId, examId: { $in: exams.map(e => e._id) } });
    const completedExamIds = new Set(results.map(r => r.examId.toString()));
    
    const response = exams.map(exam => ({
      ...exam.toObject(),
      isCompleted: completedExamIds.has(exam._id.toString()),
      result: results.find(r => r.examId.toString() === exam._id.toString()) || null
    }));

    ApiResponse.success(res, response);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Create exam (Senior Cadet / PI Staff only)
router.post('/', authenticate, authorize('senior_cadet', 'unit'), uploadPdf.single('file'), async (req, res) => {
  try {
    let attachedPdfUrl = '';

    if (req.file) {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const filename = `exam-pdf-${uniqueSuffix}${path.extname(req.file.originalname)}`;
      
      const uploadStream = gridfsBucket.openUploadStream(filename, {
        contentType: req.file.mimetype,
      });
      
      uploadStream.end(req.file.buffer);
      
      await new Promise<void>((resolve, reject) => {
        uploadStream.on('finish', () => resolve());
        uploadStream.on('error', reject);
      });
      
      attachedPdfUrl = `/api/v1/files/${filename}`;
    }

    const examData = { ...req.body };
    if (attachedPdfUrl) {
      examData.attachedPdfUrl = attachedPdfUrl;
    }

    const exam = new Exam({ ...examData, createdBy: req.user?.userId });
    await exam.save();
    ApiResponse.created(res, exam, 'Exam created successfully');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Submit exam answers
router.post('/:id/submit', authenticate, async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);
    if (!exam) { ApiResponse.notFound(res, 'Exam not found'); return; }

    const existingResult = await ExamResult.findOne({ userId: req.user?.userId, examId: exam._id });
    if (existingResult) {
      ApiResponse.error(res, 'You have already submitted this exam', 400);
      return;
    }

    const { answers } = req.body; // array of selected option indices
    
    let score = 0;
    let totalPoints = 0;
    const answerRecords = [];

    for (let i = 0; i < exam.questions.length; i++) {
      const q = exam.questions[i];
      const selectedOption = answers[i];
      totalPoints += q.points;
      
      if (selectedOption === q.correctOptionIndex) {
        score += q.points;
      }
      answerRecords.push({ questionIndex: i, selectedOptionIndex: selectedOption });
    }

    const passed = (score / totalPoints) * 100 >= exam.passingScore;

    const result = new ExamResult({
      userId: req.user?.userId,
      examId: exam._id,
      score,
      totalPoints,
      passed,
      answers: answerRecords,
    });

    await result.save();
    
    ApiResponse.success(res, result, 'Exam submitted successfully');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
