import mongoose, { Document, Schema, Model } from 'mongoose';

export interface ILeaveForm extends Document {
  userId: mongoose.Types.ObjectId;
  formType: 'leave' | 'camp_registration' | 'equipment' | 'achievement' | 'grievance';
  dateFrom: Date;
  dateTo: Date;
  reason: string;
  reasonType: 'medical' | 'personal' | 'family' | 'other';
  contactDuringLeave: string;
  attachmentUrl: string;
  status: 'pending' | 'senior_approved' | 'approved' | 'rejected';
  seniorReviewedBy: mongoose.Types.ObjectId;
  seniorReviewedAt: Date;
  seniorRemarks: string;
  unitReviewedBy: mongoose.Types.ObjectId;
  unitReviewedAt: Date;
  unitRemarks: string;
  isAnonymous: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const leaveFormSchema = new Schema<ILeaveForm>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    formType: { type: String, enum: ['leave', 'camp_registration', 'equipment', 'achievement', 'grievance'], default: 'leave' },
    dateFrom: { type: Date, required: true },
    dateTo: { type: Date, required: true },
    reason: { type: String, required: true },
    reasonType: { type: String, enum: ['medical', 'personal', 'family', 'other'], default: 'personal' },
    contactDuringLeave: { type: String, default: '' },
    attachmentUrl: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'senior_approved', 'approved', 'rejected'], default: 'pending' },
    seniorReviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    seniorReviewedAt: { type: Date },
    seniorRemarks: { type: String, default: '' },
    unitReviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    unitReviewedAt: { type: Date },
    unitRemarks: { type: String, default: '' },
    isAnonymous: { type: Boolean, default: false },
  },
  { timestamps: true }
);

leaveFormSchema.index({ userId: 1, status: 1 });
leaveFormSchema.index({ status: 1 });

export const LeaveForm: Model<ILeaveForm> = mongoose.model<ILeaveForm>('LeaveForm', leaveFormSchema);
