import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IAttendanceSession extends Document {
  sessionType: 'parade' | 'pt' | 'theory' | 'camp';
  location: { lat: number; lng: number };
  radius: number;
  expiresAt: Date;
  createdBy: mongoose.Types.ObjectId;
  qrSecret: string;
  markedUsers: Array<{
    user: mongoose.Types.ObjectId;
    markedAt: Date;
    deviceLocation: { lat: number; lng: number };
  }>;
  isActive: boolean;
  createdAt: Date;
}

const attendanceSessionSchema = new Schema<IAttendanceSession>(
  {
    sessionType: { type: String, enum: ['parade', 'pt', 'theory', 'camp'], required: true },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
    },
    radius: { type: Number, default: 100 }, // meters
    expiresAt: { type: Date, required: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    qrSecret: { type: String, required: true },
    markedUsers: [
      {
        user: { type: Schema.Types.ObjectId, ref: 'User' },
        markedAt: { type: Date, default: Date.now },
        deviceLocation: {
          lat: { type: Number },
          lng: { type: Number },
        },
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

attendanceSessionSchema.index({ createdBy: 1, createdAt: -1 });

export const AttendanceSession: Model<IAttendanceSession> = mongoose.model<IAttendanceSession>('AttendanceSession', attendanceSessionSchema);
