import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IQuestion {
  text: string;
  options: string[];
  correctOptionIndex: number;
  points: number;
}

export interface IExam extends Document {
  title: string;
  description: string;
  wing: 'army' | 'navy' | 'air_force' | 'all';
  createdBy: mongoose.Types.ObjectId;
  questions: IQuestion[];
  durationMinutes: number;
  passingScore: number;
  isActive: boolean;
  scheduledDate?: Date;
  attachedPdfUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

const questionSchema = new Schema<IQuestion>({
  text: { type: String, required: true },
  options: [{ type: String, required: true }],
  correctOptionIndex: { type: Number, required: true },
  points: { type: Number, default: 1 },
});

const examSchema = new Schema<IExam>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    wing: { type: String, enum: ['army', 'navy', 'air_force', 'all'], default: 'all' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    questions: [questionSchema],
    durationMinutes: { type: Number, default: 30 },
    passingScore: { type: Number, default: 40 },
    isActive: { type: Boolean, default: true },
    scheduledDate: { type: Date },
    attachedPdfUrl: { type: String, default: '' },
  },
  { timestamps: true }
);

examSchema.index({ wing: 1, isActive: 1 });
examSchema.index({ scheduledDate: 1 });

export const Exam: Model<IExam> = mongoose.model<IExam>('Exam', examSchema);
