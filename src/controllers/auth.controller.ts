import { Request, Response } from 'express';
import { User } from '../models/User.model';
import { generateTokenPair, verifyRefreshToken } from '../utils/jwt';
import { ApiResponse } from '../utils/response';
import { logger } from '../utils/logger';

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { serviceNumber, name, email, phone, password, wing, role } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({
      $or: [{ serviceNumber }, { email }],
    });
    if (existingUser) {
      ApiResponse.badRequest(res, 'User with this service number or email already exists');
      return;
    }

    // Create user
    const user = new User({
      serviceNumber,
      name,
      email,
      phone,
      passwordHash: password, // Will be hashed by pre-save hook
      wing,
      role: role || 'cadet',
    });

    // Generate tokens
    const tokenPayload = { userId: user._id.toString(), role: user.role, serviceNumber: user.serviceNumber };
    const tokens = generateTokenPair(tokenPayload);

    // Save refresh token
    user.refreshToken = tokens.refreshToken;
    await user.save();

    logger.info(`New user registered: ${user.serviceNumber} (${user.role})`);

    ApiResponse.created(res, {
      user: {
        id: user._id,
        serviceNumber: user.serviceNumber,
        name: user.name,
        email: user.email,
        role: user.role,
        wing: user.wing,
      },
      ...tokens,
    }, 'Registration successful');
  } catch (error: any) {
    logger.error('Registration error:', error);
    ApiResponse.error(res, error.message);
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { serviceNumber, password } = req.body;

    if (!serviceNumber || !password) {
      ApiResponse.badRequest(res, 'Service number and password are required');
      return;
    }

    // Find user with password field
    const user = await User.findOne({ serviceNumber }).select('+passwordHash');
    if (!user) {
      ApiResponse.unauthorized(res, 'Invalid credentials');
      return;
    }

    if (!user.isActive) {
      ApiResponse.forbidden(res, 'Account is deactivated. Contact your unit.');
      return;
    }

    // Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      ApiResponse.unauthorized(res, 'Invalid credentials');
      return;
    }

    // Generate tokens
    const tokenPayload = { userId: user._id.toString(), role: user.role, serviceNumber: user.serviceNumber };
    const tokens = generateTokenPair(tokenPayload);

    // Update user
    user.refreshToken = tokens.refreshToken;
    user.lastLogin = new Date();
    await user.save();

    logger.info(`User logged in: ${user.serviceNumber}`);

    ApiResponse.success(res, {
      user: {
        id: user._id,
        serviceNumber: user.serviceNumber,
        name: user.name,
        email: user.email,
        role: user.role,
        wing: user.wing,
        rank: user.rank,
        profilePhoto: user.profilePhoto,
      },
      ...tokens,
    }, 'Login successful');
  } catch (error: any) {
    logger.error('Login error:', error);
    ApiResponse.error(res, error.message);
  }
};

export const refreshToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) {
      ApiResponse.badRequest(res, 'Refresh token is required');
      return;
    }

    const payload = verifyRefreshToken(token);
    const user = await User.findById(payload.userId).select('+refreshToken');

    if (!user || user.refreshToken !== token) {
      ApiResponse.unauthorized(res, 'Invalid refresh token');
      return;
    }

    const tokenPayload = { userId: user._id.toString(), role: user.role, serviceNumber: user.serviceNumber };
    const tokens = generateTokenPair(tokenPayload);

    user.refreshToken = tokens.refreshToken;
    await user.save();

    ApiResponse.success(res, tokens, 'Token refreshed');
  } catch (error: any) {
    ApiResponse.unauthorized(res, 'Invalid or expired refresh token');
  }
};

export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    if (req.user) {
      await User.findByIdAndUpdate(req.user.userId, { refreshToken: '' });
    }
    ApiResponse.success(res, null, 'Logged out successfully');
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findById(req.user?.userId);
    if (!user) {
      ApiResponse.notFound(res, 'User not found');
      return;
    }
    ApiResponse.success(res, user);
  } catch (error: any) {
    ApiResponse.error(res, error.message);
  }
};
