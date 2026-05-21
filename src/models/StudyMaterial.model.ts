import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IStudyMaterial extends Document {
  title: string;
  description: string;
  subject: string;
  wing: 'army' | 'navy' | 'air_force' | 'all';
  type: 'pdf' | 'text';
  fileUrl: string;
  fileSize: number;
  downloadCount: number;
  content: string;
  tags: string[];
  isActive: boolean;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const studyMaterialSchema = new Schema<IStudyMaterial>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    subject: { type: String, required: true, trim: true },
    wing: { type: String, enum: ['army', 'navy', 'air_force', 'all'], default: 'all' },
    type: { type: String, enum: ['pdf', 'text'], required: true },
    fileUrl: { type: String, default: '' },
    fileSize: { type: Number, default: 0 },
    downloadCount: { type: Number, default: 0 },
    content: { type: String, default: '' },
    tags: [{ type: String }],
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

studyMaterialSchema.index({ subject: 1, wing: 1 });
studyMaterialSchema.index({ type: 1 });

export const StudyMaterial: Model<IStudyMaterial> = mongoose.model<IStudyMaterial>('StudyMaterial', studyMaterialSchema);
