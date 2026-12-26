import { Schema, model, Document, Types } from 'mongoose';

export type AssessmentResultStatus = 'IN_PROGRESS' | 'PASSED' | 'FAILED' | 'PENDING';

export interface IAssessmentResult extends Document {
  assessmentId: Types.ObjectId;
  userId: Types.ObjectId;
  score: number;
  status: AssessmentResultStatus;
  startedAt?: Date;
  submittedAt?: Date;
  timeSpentSeconds?: number;
  tabSwitches?: number;
  proctoringStrikes?: number;
  proctoringViolations?: string[];
  terminatedForProctoring?: boolean;
  aiAutoGraded?: boolean;
  humanVerified?: boolean;
  humanVerifiedAt?: Date;
}

const AssessmentResultSchema = new Schema<IAssessmentResult>({
  assessmentId: { type: Schema.Types.ObjectId, ref: 'Assessment', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'Candidate', required: true },
  score: { type: Number, default: 0 },
  status: { type: String, enum: ['IN_PROGRESS', 'PASSED', 'FAILED', 'PENDING'], default: 'PENDING' },
  startedAt: { type: Date, default: Date.now },
  submittedAt: { type: Date },
  timeSpentSeconds: { type: Number, default: 0 },
  tabSwitches: { type: Number, default: 0 },
  proctoringStrikes: { type: Number, default: 0 },
  proctoringViolations: [{ type: String }],
  terminatedForProctoring: { type: Boolean, default: false },
  aiAutoGraded: { type: Boolean, default: false },
  humanVerified: { type: Boolean, default: false },
  humanVerifiedAt: { type: Date }
}, { timestamps: true });

export const AssessmentResult = model<IAssessmentResult>('AssessmentResult', AssessmentResultSchema);
