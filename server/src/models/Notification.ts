import { Schema, model, Document, Types } from 'mongoose';

export interface INotification extends Document {
  recipientId?: Types.ObjectId;
  title: string;
  message: string;
  type: string; // e.g., EXAM_PUBLISHED, EXAM_SUBMITTED, RESULT_RELEASED, CHAT_MESSAGE
  recipientType: 'CANDIDATE' | 'REZULTER' | 'SUPER_ADMIN';
  isRead: boolean;
  isActionRequired: boolean;
  relatedType?: string; // e.g., EXAM, CHAT
  relatedId?: Types.ObjectId;
}

const NotificationSchema = new Schema<INotification>({
  recipientId: { type: Schema.Types.ObjectId, index: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  type: { type: String, required: true },
  recipientType: { type: String, enum: ['CANDIDATE', 'REZULTER', 'SUPER_ADMIN'], required: true },
  isRead: { type: Boolean, default: false },
  isActionRequired: { type: Boolean, default: false },
  relatedType: { type: String },
  relatedId: { type: Schema.Types.ObjectId }
}, { timestamps: true });

export const Notification = model<INotification>('Notification', NotificationSchema);
