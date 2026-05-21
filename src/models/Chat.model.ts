import mongoose, { Document, Schema, Model } from 'mongoose';

export interface IMessage {
  _id?: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  content: string;
  type: 'text' | 'image' | 'pdf';
  isPinned: boolean;
  replyTo: mongoose.Types.ObjectId | null;
  readBy: Array<{ user: mongoose.Types.ObjectId; readAt: Date }>;
  createdAt: Date;
}

export interface IChat extends Document {
  name: string;
  type: 'group' | 'direct';
  groupType: 'platoon' | 'company' | 'wing' | 'unit' | 'custom';
  participants: mongoose.Types.ObjectId[];
  admins: mongoose.Types.ObjectId[];
  messages: IMessage[];
  lastMessage: string;
  lastMessageAt: Date;
  createdBy: mongoose.Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
}

const messageSchema = new Schema<IMessage>({
  sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  content: { type: String, required: true },
  type: { type: String, enum: ['text', 'image', 'pdf'], default: 'text' },
  isPinned: { type: Boolean, default: false },
  replyTo: { type: Schema.Types.ObjectId, default: null },
  readBy: [{ user: { type: Schema.Types.ObjectId, ref: 'User' }, readAt: { type: Date, default: Date.now } }],
  createdAt: { type: Date, default: Date.now },
});

const chatSchema = new Schema<IChat>(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['group', 'direct'], default: 'group' },
    groupType: { type: String, enum: ['platoon', 'company', 'wing', 'unit', 'custom'], default: 'custom' },
    participants: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    admins: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    messages: [messageSchema],
    lastMessage: { type: String, default: '' },
    lastMessageAt: { type: Date, default: Date.now },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

chatSchema.index({ participants: 1 });
chatSchema.index({ lastMessageAt: -1 });

export const Chat: Model<IChat> = mongoose.model<IChat>('Chat', chatSchema);
