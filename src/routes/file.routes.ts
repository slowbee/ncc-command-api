import { Router } from 'express';
import { gridfsBucket } from '../config/database';
import mongoose from 'mongoose';
import { ApiResponse } from '../utils/response';
import { logger } from '../utils/logger';

const router = Router();

// GET /api/v1/files/:filename
router.get('/:filename', async (req, res) => {
  try {
    const filename = req.params.filename;

    if (!gridfsBucket) {
      return ApiResponse.error(res, 'GridFS is not initialized', 500);
    }

    // Find the file in GridFS
    const files = await gridfsBucket.find({ filename }).toArray();

    if (!files || files.length === 0) {
      return ApiResponse.notFound(res, 'File not found');
    }

    const file = files[0];

    // Set correct content-type
    res.set('Content-Type', file.contentType || 'application/octet-stream');
    res.set('Content-Length', file.length.toString());

    // Stream the file to response
    const downloadStream = gridfsBucket.openDownloadStreamByName(filename);
    
    downloadStream.on('error', (err) => {
      logger.error('Error streaming file from GridFS:', err);
      if (!res.headersSent) {
        ApiResponse.error(res, 'Error streaming file', 500);
      }
    });

    downloadStream.pipe(res);
  } catch (error) {
    logger.error('File fetch error:', error);
    ApiResponse.error(res, 'Internal server error', 500);
  }
});

export default router;
