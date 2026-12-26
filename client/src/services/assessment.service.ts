import { api } from './api';
import { invalidateCache } from '../utils/queryCache';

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

export interface CandidateAssessmentItem {
  _id: string;
  title: string;
  description?: string;
  durationInMinutes: number;
  scheduledStartTime?: string | null;
  scheduledEndTime?: string | null;
  inviteToken: string;
  rezulter: string;
  status: string;
  hasAttempted: boolean;
  score: number | null;
  resultStatus: 'PASSED' | 'FAILED' | 'PENDING' | null;
  submittedAt: string | null;
  createdAt: string;
}

export interface QuestionForTaking {
  _id: string;
  questionType: 'mcq' | 'one_word' | 'descriptive';
  questionText: string;
  maxMarks: number;
  displayOptions?: {
    _id: string;
    optText: string;
  }[];
}

export interface AssessmentForTakingResponse {
  alreadySubmitted: boolean;
  remainingSeconds?: number;
  startedAt?: string;
  assessment: {
    _id: string;
    title: string;
    description?: string;
    durationInMinutes: number;
    passingThreshold?: number;
    isQuestionsInOrder: boolean;
    isImmediateResult: boolean;
    lockdownBrowser?: boolean;
  };
  questions: QuestionForTaking[];
  result?: any;
}

export interface SubmitAnswerPayload {
  questionId: string;
  questionType: 'mcq' | 'one_word' | 'descriptive';
  userMCQAnswer?: string[];
  userOneWordAnswer?: string;
  userDescriptiveAnswer?: string;
}

export interface SubmitAssessmentPayload {
  answers: SubmitAnswerPayload[];
  timeSpentSeconds?: number;
  tabSwitches?: number;
  proctoringStrikes?: number;
  proctoringViolations?: string[];
  terminatedForProctoring?: boolean;
}

export interface AssessmentResultBreakdown {
  assessmentTitle: string;
  durationInMinutes: number;
  isImmediateResult?: boolean;
  score: number | null;
  totalPossibleMarks: number | null;
  percentage: number | null;
  status: 'PASSED' | 'FAILED' | 'PENDING';
  proctoringStrikes?: number;
  proctoringViolations?: string[];
  terminatedForProctoring?: boolean;
  submittedAt: string;
  review: {
    questionId: string;
    questionText: string;
    questionType: string;
    maxMarks: number;
    earnedMarks: number;
    options?: {
      optText: string;
      isCorrect: boolean;
    }[];
    correctOneWordAnswer?: string;
    referenceAnswer?: string;
    userMCQAnswer?: string[];
    userOneWordAnswer?: string;
    userDescriptiveAnswer?: string;
    feedback?: string;
  }[];
}

export const assessmentService = {
  // Rezulter / Admin APIs
  getRezulterDashboard: async () => {
    const response = await api.get('/assessments/rezulter/dashboard');
    return response.data;
  },
  createAssessment: async (data: CreateAssessmentDTO) => {
    const response = await api.post('/assessments', data);
    invalidateCache('rezulter:');
    return response.data;
  },
  getAllAssessments: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    status?: string;
    sortField?: string;
    sortOrder?: 'asc' | 'desc';
  }) => {
    const response = await api.get('/assessments', { params });
    return response.data;
  },
  getAssessmentDetailsForRezulter: async (id: string) => {
    const response = await api.get(`/assessments/details/${id}`);
    return response.data;
  },
  updateAssessment: async (id: string, data: Partial<CreateAssessmentDTO>) => {
    const response = await api.put(`/assessments/${id}`, data);
    invalidateCache('rezulter:');
    return response.data;
  },
  updateAssessmentStatus: async (id: string, status: AssessmentStatus) => {
    const response = await api.patch(`/assessments/${id}/status`, { status });
    invalidateCache('rezulter:');
    return response.data;
  },
  getSubmissionDetails: async (assessmentId: string, userId: string) => {
    const response = await api.get(`/assessments/${assessmentId}/submissions/${userId}`);
    return response.data;
  },
  gradeSubmission: async (
    assessmentId: string,
    userId: string,
    grades: { questionId: string; earnedMarks: number; feedback?: string }[]
  ) => {
    const response = await api.patch(`/assessments/${assessmentId}/submissions/${userId}/grade`, { grades });
    invalidateCache('rezulter:');
    return response.data;
  },
  autoEvaluateSubmission: async (assessmentId: string, userId: string) => {
    const response = await api.post(`/assessments/${assessmentId}/submissions/${userId}/auto-evaluate`);
    invalidateCache('rezulter:');
    return response.data;
  },
  deleteAssessment: async (id: string) => {
    const response = await api.delete(`/assessments/${id}`);
    invalidateCache('rezulter:');
    return response.data;
  },

  // Candidate APIs
  getCandidateAssessments: async (): Promise<{ success: boolean; data: CandidateAssessmentItem[] }> => {
    const response = await api.get('/assessments/candidate');
    return response.data;
  },

  joinByToken: async (token: string) => {
    const response = await api.get(`/assessments/join/${token}`);
    invalidateCache('candidate:');
    return response.data;
  },

  getForTaking: async (id: string): Promise<{ success: boolean; data: AssessmentForTakingResponse }> => {
    const response = await api.get(`/assessments/${id}/take`);
    return response.data;
  },

  submitAssessment: async (id: string, payload: SubmitAssessmentPayload) => {
    const response = await api.post(`/assessments/${id}/submit`, payload);
    invalidateCache('candidate:');
    return response.data;
  },

  getResult: async (id: string): Promise<{ success: boolean; data: AssessmentResultBreakdown }> => {
    const response = await api.get(`/assessments/${id}/result`);
    return response.data;
  }
};
