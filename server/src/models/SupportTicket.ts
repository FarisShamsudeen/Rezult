import { Schema, model, Document, Types } from 'mongoose';

export type TicketStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface ITicketMessage {
  senderId: Types.ObjectId;
  senderRole: 'candidate' | 'rezulter' | 'super_admin';
  senderName: string;
  text: string;
  createdAt: Date;
}

export interface ISupportTicket extends Document {
  ticketCode: string;
  reporterId: Types.ObjectId;
  reporterRole: 'candidate' | 'rezulter';
  reporterName: string;
  reporterEmail: string;
  targetRole: 'rezulter' | 'super_admin';
  targetRezulterId?: Types.ObjectId;
  category: string;
  priority: TicketPriority;
  title: string;
  description: string;
  status: TicketStatus;
  messages: ITicketMessage[];
}

const SupportTicketSchema = new Schema<ISupportTicket>({
  ticketCode: { type: String, required: true, unique: true },
  reporterId: { type: Schema.Types.ObjectId, required: true },
  reporterRole: { type: String, enum: ['candidate', 'rezulter'], required: true },
  reporterName: { type: String, required: true },
  reporterEmail: { type: String, required: true },
  targetRole: { type: String, enum: ['rezulter', 'super_admin'], default: 'super_admin' },
  targetRezulterId: { type: Schema.Types.ObjectId, ref: 'Rezulter' },
  category: { type: String, default: 'General' },
  priority: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH'], default: 'MEDIUM' },
  title: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  status: { type: String, enum: ['PENDING', 'IN_PROGRESS', 'RESOLVED'], default: 'PENDING' },
  messages: [
    {
      senderId: { type: Schema.Types.ObjectId, required: true },
      senderRole: { type: String, enum: ['candidate', 'rezulter', 'super_admin'], required: true },
      senderName: { type: String, required: true },
      text: { type: String, required: true },
      createdAt: { type: Date, default: Date.now },
    },
  ],
}, { timestamps: true });

export const SupportTicket = model<ISupportTicket>('SupportTicket', SupportTicketSchema);
