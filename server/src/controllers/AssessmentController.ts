import { Request, Response } from 'express';
import { z } from 'zod';
import { AssessmentService } from '../services/AssessmentService';
import { sendResponse } from '../utils/responseHandler';
import { StatusCode } from '../enums';
import {
  createAssessmentSchema,
  updateAssessmentSchema,
  updateAssessmentStatusSchema,
  submitAssessmentSchema,
  gradeSubmissionSchema,
} from '../validations/assessment.validation';

function handleControllerError(res: Response, error: unknown, fallbackMessage: string) {
  if (error instanceof z.ZodError) {
    return sendResponse(
      res,
      StatusCode.BAD_REQUEST,
      false,
      null,
      error.issues.map((e) => e.message).join(', ')
    );
  }
  const message = error instanceof Error ? error.message : fallbackMessage;
  const lower = message.toLowerCase();
  if (lower.includes('unauthorized')) {
    return sendResponse(res, StatusCode.FORBIDDEN, false, null, message);
  }
  if (lower.includes('not found')) {
    return sendResponse(res, StatusCode.NOT_FOUND, false, null, message);
  }
  if (lower.includes('premium_subscription_required')) {
    return sendResponse(res, StatusCode.FORBIDDEN, false, null, 'PREMIUM_SUBSCRIPTION_REQUIRED');
  }
  if (
    lower.includes('draft') ||
    lower.includes('scheduled') ||
    lower.includes('closed') ||
    lower.includes('completed') ||
    lower.includes('time limit') ||
    lower.includes('cannot replace')
  ) {
    return sendResponse(res, StatusCode.BAD_REQUEST, false, null, message);
  }
  console.error(fallbackMessage, error);
  return sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, message || fallbackMessage);
}

export class AssessmentController {
  constructor(private assessmentService: AssessmentService) {}

  async create(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const dto = createAssessmentSchema.parse(req.body);
      const newAssessment = await this.assessmentService.createAssessment(user.id, dto);
      return sendResponse(res, StatusCode.CREATED, true, newAssessment);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to create assessment');
    }
  }

  async update(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;
      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const dto = updateAssessmentSchema.parse(req.body);
      const updated = await this.assessmentService.updateAssessment(id, user.id, dto);
      return sendResponse(res, StatusCode.OK, true, updated);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to update assessment');
    }
  }

  async updateStatus(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;
      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const { status } = updateAssessmentStatusSchema.parse(req.body);
      const updated = await this.assessmentService.updateAssessmentStatus(id, user.id, status);
      return sendResponse(res, StatusCode.OK, true, updated);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to update assessment status');
    }
  }

  async getRezulterDashboard(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const stats = await this.assessmentService.getRezulterDashboardStats(user.id);
      return sendResponse(res, StatusCode.OK, true, stats);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to load dashboard stats');
    }
  }

  async getAll(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 10;
      const search = (req.query.search as string) || '';
      const status = (req.query.status as string) || undefined;
      const sortField = (req.query.sortField as string) || undefined;
      const sortOrder = (req.query.sortOrder as 'asc' | 'desc') || undefined;

      const result = await this.assessmentService.getAllAssessmentsByRezulter(user.id, {
        page,
        limit,
        search,
        status,
        sortField,
        sortOrder,
      });
      return sendResponse(res, StatusCode.OK, true, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to fetch assessments');
    }
  }

  async getByIdForRezulter(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;

      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const result = await this.assessmentService.getAssessmentByIdForRezulter(id, user.id);
      return sendResponse(res, StatusCode.OK, true, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to load assessment details');
    }
  }

  async getSubmissionDetails(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;
      const userId = req.params.userId as string;

      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const details = await this.assessmentService.getCandidateSubmissionDetails(id, user.id, userId);
      return sendResponse(res, StatusCode.OK, true, details);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to load candidate submission');
    }
  }

  async gradeSubmission(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;
      const userId = req.params.userId as string;

      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const dto = gradeSubmissionSchema.parse(req.body);
      const updated = await this.assessmentService.gradeCandidateSubmission(id, user.id, userId, dto);
      return sendResponse(res, StatusCode.OK, true, updated, 'Submission graded successfully');
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to grade submission');
    }
  }

  async autoEvaluateSubmission(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;
      const userId = req.params.userId as string;

      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const updated = await this.assessmentService.autoEvaluateSubmissionWithRag(id, user.id, userId);
      return sendResponse(res, StatusCode.OK, true, updated, 'AI/RAG evaluation completed');
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to auto-evaluate submission');
    }
  }

  async deleteAssessment(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;

      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      await this.assessmentService.deleteAssessment(id, user.id);
      return sendResponse(res, StatusCode.OK, true, null, 'Assessment deleted successfully');
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to delete assessment');
    }
  }

  async getCandidateAssessments(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const assessments = await this.assessmentService.getAvailableAssessmentsForCandidate(user.id);
      return sendResponse(res, StatusCode.OK, true, assessments);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to fetch candidate assessments');
    }
  }

  async joinByToken(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const token = req.params.token as string;
      if (!token) {
        return sendResponse(res, StatusCode.BAD_REQUEST, false, null, 'Token is required');
      }

      const assessment = await this.assessmentService.getAssessmentByInviteToken(token, user?.id);
      if (!assessment) {
        return sendResponse(res, StatusCode.NOT_FOUND, false, null, 'Assessment not found with this code');
      }

      return sendResponse(res, StatusCode.OK, true, assessment);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to join assessment');
    }
  }

  async getForTaking(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;

      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const data = await this.assessmentService.getAssessmentForTaking(id, user.id);
      return sendResponse(res, StatusCode.OK, true, data);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to load assessment');
    }
  }

  async submitAssessment(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;

      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const submission = submitAssessmentSchema.parse(req.body);
      const result = await this.assessmentService.submitAssessment(id, user.id, submission);
      return sendResponse(res, StatusCode.OK, true, result, 'Assessment submitted successfully');
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to submit assessment');
    }
  }

  async getResult(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const id = req.params.id as string;

      if (!user || !user.id) {
        return sendResponse(res, StatusCode.UNAUTHORIZED, false, null, 'Unauthorized');
      }

      const result = await this.assessmentService.getCandidateAssessmentResult(id, user.id);
      return sendResponse(res, StatusCode.OK, true, result);
    } catch (error: unknown) {
      return handleControllerError(res, error, 'Failed to load assessment result');
    }
  }
}
