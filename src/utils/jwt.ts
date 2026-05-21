import jwt, { SignOptions } from 'jsonwebtoken';

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'ncc-dev-access-secret';
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'ncc-dev-refresh-secret';

export interface TokenPayload {
  userId: string;
  role: string;
  serviceNumber: string;
}

export const generateAccessToken = (payload: TokenPayload): string => {
  const options: SignOptions = { expiresIn: 900 }; // 15 minutes in seconds
  return jwt.sign(payload as object, ACCESS_SECRET, options);
};

export const generateRefreshToken = (payload: TokenPayload): string => {
  const options: SignOptions = { expiresIn: 2592000 }; // 30 days in seconds
  return jwt.sign(payload as object, REFRESH_SECRET, options);
};

export const verifyAccessToken = (token: string): TokenPayload => {
  return jwt.verify(token, ACCESS_SECRET) as unknown as TokenPayload;
};

export const verifyRefreshToken = (token: string): TokenPayload => {
  return jwt.verify(token, REFRESH_SECRET) as unknown as TokenPayload;
};

export const generateTokenPair = (payload: TokenPayload) => ({
  accessToken: generateAccessToken(payload),
  refreshToken: generateRefreshToken(payload),
});
