import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.middleware';
import { ApiResponse } from '../utils/response';
import { User } from '../models/User.model';
import { uploadPhoto } from '../middleware/upload';
import { gridfsBucket } from '../config/database';
import path from 'path';

const router = Router();

// Get all users (Unit & Senior Cadet)
router.get('/', authenticate, authorize('unit', 'senior_cadet'), async (req, res) => {
  try {
    let query: any = { isActive: true };
    
    // If senior cadet, only show cadets in their platoon/company
    if (req.user?.role === 'senior_cadet') {
      const senior = await User.findById(req.user.userId);
      if (senior?.platoon) {
        query.platoon = senior.platoon;
      }
      query.role = 'cadet'; // Seniors only see normal cadets, or maybe other seniors in same platoon
    }

    const users = await User.find(query).select('-refreshToken');
    ApiResponse.success(res, users);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Update profile
router.patch('/me', authenticate, async (req, res) => {
  try {
    const allowedUpdates = ['name', 'email', 'phone', 'platoon', 'company', 'fcmToken'];
    const updates: any = {};
    for (const key of allowedUpdates) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    const user = await User.findByIdAndUpdate(req.user?.userId, updates, { new: true });
    ApiResponse.success(res, user, 'Profile updated');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

// Upload profile photo
router.post('/me/photo', authenticate, uploadPhoto.single('photo'), async (req, res) => {
  try {
    if (!req.file) {
      return ApiResponse.badRequest(res, 'No photo provided');
    }

    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const filename = `photo-${uniqueSuffix}${path.extname(req.file.originalname)}`;
    
    // Write the buffer to GridFS
    const uploadStream = gridfsBucket.openUploadStream(filename, {
      contentType: req.file.mimetype,
    });
    
    uploadStream.end(req.file.buffer);

    uploadStream.on('finish', async () => {
      const photoUrl = `/api/v1/files/${filename}`;
      const user = await User.findByIdAndUpdate(
        req.user?.userId,
        { profilePhoto: photoUrl },
        { new: true }
      );
      ApiResponse.success(res, user, 'Profile photo updated');
    });

    uploadStream.on('error', (err) => {
      throw err;
    });
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
});

export default router;
