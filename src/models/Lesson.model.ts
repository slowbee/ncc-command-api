import mongoose, { Document, Schema, Model } from 'mongoose';

export interface ILesson extends Document {
  subjectId: string;
  title: string;
  content: string;
  order: number;
  wing: 'army' | 'navy' | 'air_force' | 'all';
  estimatedMinutes: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const lessonSchema = new Schema<ILesson>(
  {
    subjectId: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    order: { type: Number, required: true },
    wing: { type: String, enum: ['army', 'navy', 'air_force', 'all'], default: 'all' },
    estimatedMinutes: { type: Number, default: 10 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

lessonSchema.index({ subjectId: 1, order: 1 });

export const Lesson: Model<ILesson> = mongoose.model<ILesson>('Lesson', lessonSchema);
