import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { LeaveForm } from '../models/LeaveForm.model';

const router = Router();

// Get forms (with optional filters)
router.get('/', authenticate, async (req, res) => {
  try {
    const { type, status } = req.query;
    const filter: any = {};

    // If cadet, only show own forms. If senior/unit, show all pending too
    if (req.user?.role === 'cadet') {
      filter.userId = req.user.userId;
    } else if (req.user?.role === 'senior_cadet') {
      if (status === 'pending') filter.status = 'pending';
      else filter.$or = [{ userId: req.user.userId }, { status: 'pending' }];
    }
    // Unit sees all

    if (type) filter.formType = type;
    if (status && req.user?.role !== 'senior_cadet') filter.status = status;

    const forms = await LeaveForm.find(filter)
      .populate('userId', 'name serviceNumber rank wing platoon')
      .populate('seniorReviewedBy', 'name rank')
      .populate('unitReviewedBy', 'name rank')
      .sort({ createdAt: -1 });

    ApiResponse.success(res, forms);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Submit a leave / form application
router.post('/', authenticate, async (req, res) => {
  try {
    const { formType, dateFrom, dateTo, reason, reasonType, contactDuringLeave, isAnonymous } = req.body;
    const form = new LeaveForm({
      userId: req.user?.userId,
      formType: formType || 'leave',
      dateFrom,
      dateTo,
      reason,
      reasonType,
      contactDuringLeave,
      isAnonymous: isAnonymous || false,
    });
    await form.save();
    await form.populate('userId', 'name serviceNumber rank');
    ApiResponse.created(res, form, 'Application submitted');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Senior approves
router.patch('/:id/approve', authenticate, authorize('senior_cadet', 'unit'), async (req, res) => {
  try {
    const form = await LeaveForm.findById(req.params.id);
    if (!form) { ApiResponse.notFound(res, 'Form not found'); return; }

    if (req.user?.role === 'senior_cadet') {
      if (form.status !== 'pending') { ApiResponse.badRequest(res, 'Form is not pending'); return; }
      form.status = 'senior_approved';
      form.seniorReviewedBy = req.user.userId as any;
      form.seniorReviewedAt = new Date();
      form.seniorRemarks = req.body.remarks || '';
    }

    await form.save();
    ApiResponse.success(res, form, 'Form approved by senior');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Unit final approves
router.patch('/:id/final-approve', authenticate, authorize('unit'), async (req, res) => {
  try {
    const form = await LeaveForm.findById(req.params.id);
    if (!form) { ApiResponse.notFound(res, 'Form not found'); return; }
    if (form.status !== 'senior_approved' && form.status !== 'pending') {
      ApiResponse.badRequest(res, 'Form must be senior-approved or pending'); return;
    }

    form.status = 'approved';
    form.unitReviewedBy = req.user?.userId as any;
    form.unitReviewedAt = new Date();
    form.unitRemarks = req.body.remarks || '';
    await form.save();
    ApiResponse.success(res, form, 'Form approved');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Reject
router.patch('/:id/reject', authenticate, authorize('senior_cadet', 'unit'), async (req, res) => {
  try {
    const form = await LeaveForm.findById(req.params.id);
    if (!form) { ApiResponse.notFound(res, 'Form not found'); return; }

    form.status = 'rejected';
    if (req.user?.role === 'senior_cadet') {
      form.seniorReviewedBy = req.user.userId as any;
      form.seniorReviewedAt = new Date();
      form.seniorRemarks = req.body.remarks || 'Rejected';
    } else {
      form.unitReviewedBy = req.user?.userId as any;
      form.unitReviewedAt = new Date();
      form.unitRemarks = req.body.remarks || 'Rejected';
    }
    await form.save();
    ApiResponse.success(res, form, 'Form rejected');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
