import { Schema, model, Document, Types } from 'mongoose';

export interface ISubscription extends Document {
  rezulterId: Types.ObjectId;
  startedAt: Date;
  renewsAt: Date;
  isPaid: boolean;
  type: 'perAssessment' | 'perMonth';
  amountPaid: number;
  paymentRef: string;
  remainingCredits: number;
  status: 'ACTIVE' | 'EXPIRED';
}

const SubscriptionSchema = new Schema<ISubscription>({
  rezulterId: { type: Schema.Types.ObjectId, ref: 'Rezulter', required: true, index: true },
  startedAt: { type: Date, default: Date.now },
  renewsAt: { type: Date, required: true },
  isPaid: { type: Boolean, default: false },
  type: { type: String, enum: ['perAssessment', 'perMonth'], required: true },
  amountPaid: { type: Number, default: 0 },
  paymentRef: { type: String, required: true },
  remainingCredits: { type: Number, default: 0 },
  status: { type: String, enum: ['ACTIVE', 'EXPIRED'], default: 'ACTIVE' }
}, { timestamps: true });

export const Subscription = model<ISubscription>('Subscription', SubscriptionSchema);
