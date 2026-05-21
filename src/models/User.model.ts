import mongoose, { Document, Schema, Model } from 'mongoose';
import bcrypt from 'bcryptjs';

export interface IUser extends Document {
  serviceNumber: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: 'cadet' | 'senior_cadet' | 'unit';
  wing: 'army' | 'navy' | 'air_force';
  unit: mongoose.Types.ObjectId;
  platoon: string;
  company: string;
  rank: string;
  certificateLevel: 'A' | 'B' | 'C';
  fcmToken: string;
  profilePhoto: string;
  achievements: mongoose.Types.ObjectId[];
  totalPoints: number;
  attendancePercentage: number;
  isActive: boolean;
  biometricEnabled: boolean;
  refreshToken: string;
  lastLogin: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidatePassword: string): Promise<boolean>;
}

const userSchema = new Schema<IUser>(
  {
    serviceNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, required: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['cadet', 'senior_cadet', 'unit'], default: 'cadet' },
    wing: { type: String, enum: ['army', 'navy', 'air_force'], required: true },
    unit: { type: Schema.Types.ObjectId, ref: 'Unit' },
    platoon: { type: String, default: '' },
    company: { type: String, default: '' },
    rank: { type: String, default: 'Cadet' },
    certificateLevel: { type: String, enum: ['A', 'B', 'C'], default: 'B' },
    fcmToken: { type: String, default: '' },
    profilePhoto: { type: String, default: '' },
    achievements: [{ type: Schema.Types.ObjectId, ref: 'Achievement' }],
    totalPoints: { type: Number, default: 0 },
    attendancePercentage: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    biometricEnabled: { type: Boolean, default: false },
    refreshToken: { type: String, default: '', select: false },
    lastLogin: { type: Date },
  },
  { timestamps: true }
);

// Hash password before saving
userSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  const salt = await bcrypt.genSalt(12);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  next();
});

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Index for common queries
userSchema.index({ role: 1, wing: 1 });
userSchema.index({ unit: 1 });

export const User: Model<IUser> = mongoose.model<IUser>('User', userSchema);
