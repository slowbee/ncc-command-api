import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IExamResult extends Document {
  userId: mongoose.Types.ObjectId;
  examId: mongoose.Types.ObjectId;
  score: number;
  totalPoints: number;
  passed: boolean;
  answers: { questionIndex: number; selectedOptionIndex: number }[];
  completedAt: Date;
}

const examResultSchema = new Schema<IExamResult>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    examId: { type: Schema.Types.ObjectId, ref: 'Exam', required: true },
    score: { type: Number, required: true },
    totalPoints: { type: Number, required: true },
    passed: { type: Boolean, required: true },
    answers: [
      {
        questionIndex: { type: Number, required: true },
        selectedOptionIndex: { type: Number, required: true },
      },
    ],
    completedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

examResultSchema.index({ userId: 1, examId: 1 }, { unique: true });

export const ExamResult: Model<IExamResult> = mongoose.model<IExamResult>('ExamResult', examResultSchema);
