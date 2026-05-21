import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IEvent extends Document {
  title: string;
  description: string;
  type: 'parade' | 'exam' | 'camp' | 'ceremony' | 'optional';
  date: Date;
  startTime: string;
  endTime: string;
  location: string;
  wing: 'army' | 'navy' | 'air_force' | 'all';
  createdBy: mongoose.Types.ObjectId;
  attendees: mongoose.Types.ObjectId[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const eventSchema = new Schema<IEvent>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['parade', 'exam', 'camp', 'ceremony', 'optional'], required: true },
    date: { type: Date, required: true },
    startTime: { type: String, default: '' },
    endTime: { type: String, default: '' },
    location: { type: String, default: '' },
    wing: { type: String, enum: ['army', 'navy', 'air_force', 'all'], default: 'all' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    attendees: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

eventSchema.index({ date: 1, wing: 1 });
eventSchema.index({ createdBy: 1 });

export const Event: Model<IEvent> = mongoose.model<IEvent>('Event', eventSchema);
