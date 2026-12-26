import { z } from 'zod';

const questionOptionSchema = z.object({
  optText: z.string().trim().min(1, 'Option text cannot be empty'),
  isAnswer: z.boolean(),
  optMark: z.number().min(0).optional(),
});

const questionSchema = z
  .object({
    questionType: z.enum(['mcq', 'one_word', 'descriptive']),
    questionText: z.string().trim().min(1, 'Question text is required'),
    maxMarks: z.number().positive('Max marks must be greater than 0'),
    displayOptions: z.array(questionOptionSchema).optional(),
    correctOneWordAnswer: z.string().trim().optional(),
    referenceAnswer: z.string().trim().optional(),
    ragContext: z.string().trim().optional(),
    similarityThreshold: z.number().min(0).max(100).optional(),
  })
  .superRefine((q, ctx) => {
    if (q.questionType === 'mcq') {
      if (!q.displayOptions || q.displayOptions.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'MCQ questions must have at least 2 options',
        });
      } else if (!q.displayOptions.some((o) => o.isAnswer)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'MCQ questions must have at least 1 correct option',
        });
      }
    }
    if (q.questionType === 'one_word' && !q.correctOneWordAnswer) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'One-word questions must specify a correct answer',
      });
    }
  });

const baseAssessmentFields = {
  title: z.string().trim().min(3, 'Title must be at least 3 characters'),
  description: z.string().trim().optional(),
  durationInMinutes: z.number().int().min(1, 'Duration must be at least 1 minute').max(600),
  passingThreshold: z.number().min(0).max(100).optional(),
  scheduledStartTime: z.union([z.string(), z.date()]).optional(),
  scheduledEndTime: z.union([z.string(), z.date()]).optional(),
  isQuestionsInOrder: z.boolean().optional(),
  isImmediateResult: z.boolean().optional(),
  isRestrictedOthers: z.boolean().optional(),
  lockdownBrowser: z.boolean().optional(),
  timezone: z.string().optional(),
  status: z.enum(['draft', 'scheduled', 'active', 'completed']).optional(),
};

export const createAssessmentSchema = z.object({
  ...baseAssessmentFields,
  questions: z.array(questionSchema).min(1, 'Assessment must contain at least 1 question'),
});

export const updateAssessmentSchema = z.object({
  title: baseAssessmentFields.title.optional(),
  description: baseAssessmentFields.description,
  durationInMinutes: baseAssessmentFields.durationInMinutes.optional(),
  passingThreshold: baseAssessmentFields.passingThreshold,
  scheduledStartTime: baseAssessmentFields.scheduledStartTime,
  scheduledEndTime: baseAssessmentFields.scheduledEndTime,
  isQuestionsInOrder: baseAssessmentFields.isQuestionsInOrder,
  isImmediateResult: baseAssessmentFields.isImmediateResult,
  isRestrictedOthers: baseAssessmentFields.isRestrictedOthers,
  lockdownBrowser: baseAssessmentFields.lockdownBrowser,
  timezone: baseAssessmentFields.timezone,
  status: baseAssessmentFields.status,
  questions: z.array(questionSchema).min(1).optional(),
});

export const updateAssessmentStatusSchema = z.object({
  status: z.enum(['draft', 'scheduled', 'active', 'completed']),
});

export const submitAssessmentSchema = z.object({
  answers: z.array(
    z.object({
      questionId: z.string().min(1),
      questionType: z.enum(['mcq', 'one_word', 'descriptive']),
      userMCQAnswer: z.array(z.string()).optional(),
      userOneWordAnswer: z.string().optional(),
      userDescriptiveAnswer: z.string().optional(),
    })
  ),
  timeSpentSeconds: z.number().min(0).optional(),
  tabSwitches: z.number().int().min(0).optional(),
  proctoringStrikes: z.number().int().min(0).optional(),
  proctoringViolations: z.array(z.string()).optional(),
  terminatedForProctoring: z.boolean().optional(),
});

export const gradeSubmissionSchema = z.object({
  grades: z
    .array(
      z.object({
        questionId: z.string().min(1),
        earnedMarks: z.number().min(0),
        feedback: z.string().trim().optional(),
      })
    )
    .min(1, 'At least one grade entry is required'),
});
