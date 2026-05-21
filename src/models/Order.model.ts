import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IOrder extends Document {
  orderNumber: string;
  title: string;
  content: string;
  type: 'routine' | 'special' | 'dress' | 'parade' | 'emergency';
  priority: 'urgent' | 'important' | 'routine';
  createdBy: mongoose.Types.ObjectId;
  targetRole: 'all' | 'cadets' | 'seniors';
  targetUnit: mongoose.Types.ObjectId;
  targetPlatoon: string;
  attachments: string[];
  acknowledgements: Array<{
    user: mongoose.Types.ObjectId;
    acknowledgedAt: Date;
  }>;
  expiresAt: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const orderSchema = new Schema<IOrder>(
  {
    orderNumber: { type: String, required: true, unique: true },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    type: { type: String, enum: ['routine', 'special', 'dress', 'parade', 'emergency'], default: 'routine' },
    priority: { type: String, enum: ['urgent', 'important', 'routine'], default: 'routine' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetRole: { type: String, enum: ['all', 'cadets', 'seniors'], default: 'all' },
    targetUnit: { type: Schema.Types.ObjectId, ref: 'Unit', required: true },
    targetPlatoon: { type: String, default: '' },
    attachments: [{ type: String }],
    acknowledgements: [
      {
        user: { type: Schema.Types.ObjectId, ref: 'User' },
        acknowledgedAt: { type: Date, default: Date.now },
      },
    ],
    expiresAt: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

orderSchema.index({ targetUnit: 1, createdAt: -1 });
orderSchema.index({ createdBy: 1 });

export const Order: Model<IOrder> = mongoose.model<IOrder>('Order', orderSchema);
