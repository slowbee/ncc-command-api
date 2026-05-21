import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IQuestion extends Document {
  subject: string;
  wing: 'army' | 'navy' | 'air_force' | 'all';
  difficulty: 'easy' | 'medium' | 'hard';
  certificateLevel: 'A' | 'B' | 'C' | 'all';
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  imageUrl: string;
  createdBy: mongoose.Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
}

const questionSchema = new Schema<IQuestion>(
  {
    subject: { type: String, required: true, trim: true },
    wing: { type: String, enum: ['army', 'navy', 'air_force', 'all'], default: 'all' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard'], default: 'medium' },
    certificateLevel: { type: String, enum: ['A', 'B', 'C', 'all'], default: 'all' },
    question: { type: String, required: true },
    options: [{ type: String, required: true }],
    correctAnswer: { type: Number, required: true },
    explanation: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

questionSchema.index({ subject: 1, wing: 1, difficulty: 1 });

export const Question: Model<IQuestion> = mongoose.model<IQuestion>('Question', questionSchema);
