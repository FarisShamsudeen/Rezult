export interface CreateQuestionDTO {
  questionType: 'mcq' | 'one_word' | 'descriptive';
  questionText: string;
  maxMarks: number;
  displayOptions?: {
    optText: string;
    isAnswer: boolean;
    optMark?: number;
  }[];
  correctOneWordAnswer?: string;
  referenceAnswer?: string;
  ragContext?: string;
  similarityThreshold?: number;
}

export type AssessmentStatus = 'draft' | 'scheduled' | 'active' | 'completed';

export interface CreateAssessmentDTO {
  title: string;
  description?: string;
  durationInMinutes: number;
  passingThreshold?: number;
  scheduledStartTime?: Date | string;
  scheduledEndTime?: Date | string;
  isQuestionsInOrder?: boolean;
  isImmediateResult?: boolean;
  isRestrictedOthers?: boolean;
  lockdownBrowser?: boolean;
  timezone?: string;
  status?: AssessmentStatus;
  questions: CreateQuestionDTO[];
}

export interface UpdateAssessmentDTO {
  title?: string;
  description?: string;
  durationInMinutes?: number;
  passingThreshold?: number;
  scheduledStartTime?: Date | string;
  scheduledEndTime?: Date | string;
  isQuestionsInOrder?: boolean;
  isImmediateResult?: boolean;
  isRestrictedOthers?: boolean;
  lockdownBrowser?: boolean;
  timezone?: string;
  status?: AssessmentStatus;
  questions?: CreateQuestionDTO[];
}

export interface GradeQuestionItemDTO {
  questionId: string;
  earnedMarks: number;
  feedback?: string;
}

export interface GradeSubmissionDTO {
  grades: GradeQuestionItemDTO[];
}
