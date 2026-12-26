import { IAssessmentRepository, IQuestionRepository } from '../interfaces/repositories';
import { UserResponseRepository } from '../repositories/UserResponseRepository';
import { AssessmentResultRepository } from '../repositories/AssessmentResultRepository';
import { RezulterRepository } from '../repositories/RezulterRepository';
import { NotificationService } from './NotificationService';
import { SubscriptionService } from './SubscriptionService';
import { RagEvaluationService } from './RagEvaluationService';
import { CreateAssessmentDTO, UpdateAssessmentDTO, GradeSubmissionDTO, AssessmentStatus } from '../dtos/assessment.dto';
import { SubmitAssessmentDTO } from '../dtos/submitAssessment.dto';
import { IAssessment } from '../models/Assessment';
import { IQuestion } from '../models/Question';
import { IUserResponse } from '../models/UserResponse';
import { IAssessmentResult } from '../models/AssessmentResult';
import { Types } from 'mongoose';
import crypto from 'crypto';

export class AssessmentService {
  constructor(
    private assessmentRepository: IAssessmentRepository,
    private questionRepository: IQuestionRepository,
    private userResponseRepository: UserResponseRepository = new UserResponseRepository(),
    private assessmentResultRepository: AssessmentResultRepository = new AssessmentResultRepository(),
    private rezulterRepository: RezulterRepository = new RezulterRepository(),
    private notificationService: NotificationService = new NotificationService(),
    private subscriptionService: SubscriptionService = new SubscriptionService(),
    private ragEvaluationService: RagEvaluationService = new RagEvaluationService()
  ) {}

  async createAssessment(rezulterId: string, data: CreateAssessmentDTO): Promise<IAssessment> {
    const usesPremiumFeatures = (data.questions || []).some((q) => q.questionType === 'descriptive') || Boolean(data.lockdownBrowser);
    if (usesPremiumFeatures) {
      const consumed = await this.subscriptionService.consumeCreditIfNeeded(rezulterId);
      if (!consumed) {
        throw new Error('PREMIUM_SUBSCRIPTION_REQUIRED');
      }
    }

    const inviteToken = crypto.randomBytes(4).toString('hex').toUpperCase();

    const assessmentData: Partial<IAssessment> = {
      title: data.title,
      description: data.description,
      rezulterId: new Types.ObjectId(rezulterId) as any,
      inviteToken,
      durationInMinutes: data.durationInMinutes,
      passingThreshold: data.passingThreshold ?? 40,
      scheduledStartTime: data.scheduledStartTime ? new Date(data.scheduledStartTime) : undefined,
      scheduledEndTime: data.scheduledEndTime ? new Date(data.scheduledEndTime) : undefined,
      isQuestionsInOrder: data.isQuestionsInOrder ?? false,
      isImmediateResult: data.isImmediateResult ?? true,
      isRestrictedOthers: data.isRestrictedOthers ?? true,
      lockdownBrowser: data.lockdownBrowser ?? false,
      timezone: data.timezone || 'UTC',
      status: data.status || 'active',
    };

    const newAssessment = await this.assessmentRepository.create(assessmentData);

    if (data.questions && data.questions.length > 0) {
      const questionsData: Partial<IQuestion>[] = data.questions.map(q => ({
        ...q,
        displayOptions: q.displayOptions?.map(opt => ({
          ...opt,
          optMark: opt.optMark ?? 0
        })),
        assessmentId: newAssessment._id as any,
      }));
      
      await this.questionRepository.insertMany(questionsData);
    }

    return newAssessment;
  }

  async getAllAssessmentsByRezulter(
    rezulterId: string,
    options: { page: number; limit: number; search: string; status?: string; sortField?: string; sortOrder?: 'asc' | 'desc' }
  ) {
    const { page, limit, search, status, sortField = 'createdAt', sortOrder = 'desc' } = options;
    const query: any = { rezulterId: new Types.ObjectId(rezulterId) };

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { inviteToken: { $regex: search, $options: 'i' } },
      ];
    }

    if (status && status !== 'ALL') {
      query.status = status.toLowerCase();
    }

    const allowedSortFields = new Set(['createdAt', 'scheduledStartTime', 'title', 'durationInMinutes']);
    const safeSortField = allowedSortFields.has(sortField) ? sortField : 'createdAt';
    const sortDir = sortOrder === 'asc' ? 1 : -1;

    const skip = (page - 1) * limit;

    const [assessments, totalItems] = await Promise.all([
      (this.assessmentRepository as any).model.find(query)
        .sort({ [safeSortField]: sortDir })
        .skip(skip)
        .limit(limit),
      (this.assessmentRepository as any).model.countDocuments(query)
    ]);

    // Gather attendee counts for each assessment
    const assessmentIds = assessments.map((a: any) => a._id);
    const resultsCount = await (this.assessmentResultRepository as any).model.aggregate([
      { $match: { assessmentId: { $in: assessmentIds }, status: { $ne: 'IN_PROGRESS' } } },
      { $group: { _id: '$assessmentId', count: { $sum: 1 } } }
    ]);
    const attendeeCountMap = new Map(resultsCount.map((r: any) => [r._id.toString(), r.count]));

    const data = assessments.map((a: any) => ({
      _id: a._id,
      title: a.title,
      description: a.description,
      durationInMinutes: a.durationInMinutes,
      inviteToken: a.inviteToken,
      status: a.status,
      scheduledStartTime: a.scheduledStartTime,
      scheduledEndTime: a.scheduledEndTime,
      createdAt: a.createdAt,
      attendeesCount: attendeeCountMap.get(a._id.toString()) || 0
    }));

    return {
      data,
      pagination: {
        totalItems,
        totalPages: Math.ceil(totalItems / limit),
        currentPage: page,
        pageSize: limit
      }
    };
  }

  async getRezulterDashboardStats(rezulterId: string) {
    const rezulterObjectId = new Types.ObjectId(rezulterId);
    const [allAssessments, rezulterDoc] = await Promise.all([
      (this.assessmentRepository as any).model.find({ rezulterId: rezulterObjectId }).sort({ createdAt: -1 }),
      this.rezulterRepository.findById(rezulterId)
    ]);

    const assessmentIds = allAssessments.map((a: any) => a._id);
    const results = assessmentIds.length > 0
      ? await (this.assessmentResultRepository as any).model.find({
          assessmentId: { $in: assessmentIds },
          status: { $ne: 'IN_PROGRESS' }
        }).sort({ submittedAt: -1 })
      : [];

    const attendeeCountMap = new Map<string, number>();
    const scoreSumMap = new Map<string, { sum: number; count: number }>();

    for (const r of results) {
      const key = r.assessmentId.toString();
      attendeeCountMap.set(key, (attendeeCountMap.get(key) || 0) + 1);
      const curr = scoreSumMap.get(key) || { sum: 0, count: 0 };
      curr.sum += r.score || 0;
      curr.count += 1;
      scoreSumMap.set(key, curr);
    }

    const activeExaminations = allAssessments
      .filter((a: any) => a.status === 'active')
      .slice(0, 6)
      .map((a: any) => ({
        _id: a._id,
        title: a.title,
        status: a.status,
        durationInMinutes: a.durationInMinutes,
        inviteToken: a.inviteToken,
        attendeesCount: attendeeCountMap.get(a._id.toString()) || 0,
        scheduledEndTime: a.scheduledEndTime
      }));

    const now = new Date();
    const upcomingAssessments = allAssessments
      .filter((a: any) => a.status === 'scheduled' || (a.scheduledStartTime && new Date(a.scheduledStartTime) > now))
      .slice(0, 5)
      .map((a: any) => ({
        _id: a._id,
        title: a.title,
        scheduledStartTime: a.scheduledStartTime || a.createdAt,
        durationInMinutes: a.durationInMinutes,
        inviteToken: a.inviteToken
      }));

    const recentPerformance = allAssessments.slice(0, 7).reverse().map((a: any) => {
      const agg = scoreSumMap.get(a._id.toString());
      return {
        label: a.title.slice(0, 12),
        avgScore: agg && agg.count > 0 ? Math.round(agg.sum / agg.count) : 0,
        submissions: agg?.count || 0
      };
    });

    const uniqueCandidateCount = new Set(results.map((r: any) => r.userId.toString())).size;
    const activeCandidates = Math.max(rezulterDoc?.candidateIds?.length || 0, uniqueCandidateCount);

    return {
      totalAssessments: allAssessments.length,
      activeCandidates,
      totalSubmissions: results.length,
      activeExaminations,
      upcomingAssessments,
      recentPerformance
    };
  }

  async getAssessmentByIdForRezulter(assessmentId: string, rezulterId: string) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }

    if (assessment.rezulterId.toString() !== rezulterId) {
      throw new Error('Unauthorized to view this assessment');
    }

    const questions = await this.questionRepository.findByAssessmentId(assessmentId);
    const results = await this.assessmentResultRepository.findByAssessment(assessmentId);

    const totalSubmissions = results.length;
    const passedSubmissions = results.filter(r => r.status === 'PASSED').length;
    const avgScore = totalSubmissions > 0
      ? Math.round(results.reduce((sum, r) => sum + r.score, 0) / totalSubmissions)
      : 0;

    return {
      assessment,
      questions,
      stats: {
        totalSubmissions,
        passedSubmissions,
        failedSubmissions: totalSubmissions - passedSubmissions,
        passRate: totalSubmissions > 0 ? Math.round((passedSubmissions / totalSubmissions) * 100) : 0,
        avgScore
      },
      results: results.map(r => ({
        _id: r._id,
        userId: (r.userId as any)?._id?.toString() || r.userId?.toString(),
        candidateName: (r.userId as any)?.name || 'Candidate',
        candidateEmail: (r.userId as any)?.email || '',
        candidateProfileImage: (r.userId as any)?.profileImage,
        score: r.score,
        status: r.status,
        timeSpentSeconds: r.timeSpentSeconds ?? 0,
        tabSwitches: r.tabSwitches ?? 0,
        proctoringStrikes: r.proctoringStrikes ?? 0,
        proctoringViolations: r.proctoringViolations ?? [],
        terminatedForProctoring: r.terminatedForProctoring ?? false,
        submittedAt: r.submittedAt
      }))
    };
  }

  async updateAssessment(assessmentId: string, rezulterId: string, data: UpdateAssessmentDTO) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }
    if (assessment.rezulterId.toString() !== rezulterId) {
      throw new Error('Unauthorized to update this assessment');
    }

    const updateFields: Partial<IAssessment> = {};
    if (data.title !== undefined) updateFields.title = data.title;
    if (data.description !== undefined) updateFields.description = data.description;
    if (data.durationInMinutes !== undefined) updateFields.durationInMinutes = data.durationInMinutes;
    if (data.passingThreshold !== undefined) updateFields.passingThreshold = data.passingThreshold;
    if (data.scheduledStartTime !== undefined) updateFields.scheduledStartTime = new Date(data.scheduledStartTime);
    if (data.scheduledEndTime !== undefined) updateFields.scheduledEndTime = new Date(data.scheduledEndTime);
    if (data.isQuestionsInOrder !== undefined) updateFields.isQuestionsInOrder = data.isQuestionsInOrder;
    if (data.isImmediateResult !== undefined) updateFields.isImmediateResult = data.isImmediateResult;
    if (data.isRestrictedOthers !== undefined) updateFields.isRestrictedOthers = data.isRestrictedOthers;
    if (data.lockdownBrowser !== undefined) updateFields.lockdownBrowser = data.lockdownBrowser;
    if (data.timezone !== undefined) updateFields.timezone = data.timezone;
    if (data.status !== undefined) updateFields.status = data.status;

    if (data.questions) {
      const existingSubmissions = await this.assessmentResultRepository.findByAssessment(assessmentId);
      if (existingSubmissions.length > 0) {
        throw new Error('Cannot replace questions after candidates have already submitted this assessment');
      }
      await (this.questionRepository as any).model.deleteMany({ assessmentId });
      const questionsData: Partial<IQuestion>[] = data.questions.map(q => ({
        ...q,
        displayOptions: q.displayOptions?.map(opt => ({
          ...opt,
          optMark: opt.optMark ?? 0
        })),
        assessmentId: assessment._id as any,
      }));
      await this.questionRepository.insertMany(questionsData);
    }

    const updated = await (this.assessmentRepository as any).model.findByIdAndUpdate(
      assessmentId,
      { $set: updateFields },
      { new: true }
    );
    return updated;
  }

  async updateAssessmentStatus(assessmentId: string, rezulterId: string, status: AssessmentStatus) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }
    if (assessment.rezulterId.toString() !== rezulterId) {
      throw new Error('Unauthorized to update this assessment');
    }

    const updated = await (this.assessmentRepository as any).model.findByIdAndUpdate(
      assessmentId,
      { $set: { status } },
      { new: true }
    );
    return updated;
  }

  async getCandidateSubmissionDetails(assessmentId: string, rezulterId: string, candidateUserId: string) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }
    if (assessment.rezulterId.toString() !== rezulterId) {
      throw new Error('Unauthorized to view this submission');
    }

    const result = await (this.assessmentResultRepository as any).model
      .findOne({
        assessmentId: new Types.ObjectId(assessmentId),
        userId: new Types.ObjectId(candidateUserId),
        status: { $ne: 'IN_PROGRESS' }
      })
      .populate('userId', 'name email profileImage');

    if (!result) {
      throw new Error('Submission not found');
    }

    const questions = await this.questionRepository.findByAssessmentId(assessmentId);
    const responses = await this.userResponseRepository.findByAssessmentAndUser(assessmentId, candidateUserId);
    const responseMap = new Map(responses.map(r => [r.questionId.toString(), r]));
    const totalPossibleMarks = questions.reduce((sum, q) => sum + (q.maxMarks || 0), 0);

    return {
      assessmentId: assessment._id,
      assessmentTitle: assessment.title,
      passingThreshold: assessment.passingThreshold ?? 40,
      candidate: {
        id: (result.userId as any)?._id?.toString() || candidateUserId,
        name: (result.userId as any)?.name || 'Candidate',
        email: (result.userId as any)?.email || '',
        profileImage: (result.userId as any)?.profileImage
      },
      score: result.score,
      totalPossibleMarks,
      percentage: totalPossibleMarks > 0 ? Math.round((result.score / totalPossibleMarks) * 100) : 0,
      status: result.status,
      timeSpentSeconds: result.timeSpentSeconds ?? 0,
      tabSwitches: result.tabSwitches ?? 0,
      proctoringStrikes: result.proctoringStrikes ?? 0,
      proctoringViolations: result.proctoringViolations ?? [],
      terminatedForProctoring: result.terminatedForProctoring ?? false,
      aiAutoGraded: result.aiAutoGraded ?? false,
      humanVerified: result.humanVerified ?? false,
      humanVerifiedAt: result.humanVerifiedAt,
      submittedAt: result.submittedAt,
      answers: questions.map(q => {
        const resp = responseMap.get(q._id.toString());
        return {
          questionId: q._id.toString(),
          questionText: q.questionText,
          questionType: q.questionType,
          maxMarks: q.maxMarks,
          displayOptions: q.displayOptions,
          correctOneWordAnswer: q.correctOneWordAnswer,
          referenceAnswer: q.referenceAnswer,
          userMCQAnswer: resp?.userMCQAnswer || [],
          userOneWordAnswer: resp?.userOneWordAnswer || '',
          userDescriptiveAnswer: resp?.userDescriptiveAnswer || '',
          earnedMarks: resp?.ragEvaluation?.earnedMarks ?? 0,
          similarityScore: resp?.ragEvaluation?.similarityScore ?? 0,
          isEvaluated: resp?.ragEvaluation?.isEvaluated ?? (q.questionType !== 'descriptive'),
          feedback: resp?.ragEvaluation?.feedback || ''
        };
      })
    };
  }

  async gradeCandidateSubmission(
    assessmentId: string,
    rezulterId: string,
    candidateUserId: string,
    dto: GradeSubmissionDTO
  ) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }
    if (assessment.rezulterId.toString() !== rezulterId) {
      throw new Error('Unauthorized to grade this submission');
    }

    const result = await this.assessmentResultRepository.findByAssessmentAndUser(assessmentId, candidateUserId);
    if (!result || result.status === 'IN_PROGRESS') {
      throw new Error('Completed submission not found');
    }

    const questions = await this.questionRepository.findByAssessmentId(assessmentId);
    const questionMap = new Map(questions.map(q => [q._id.toString(), q]));
    const responses = await this.userResponseRepository.findByAssessmentAndUser(assessmentId, candidateUserId);
    const responseMap = new Map(responses.map(r => [r.questionId.toString(), r]));
    const now = new Date();

    for (const grade of dto.grades) {
      const q = questionMap.get(grade.questionId);
      const resp = responseMap.get(grade.questionId);
      if (!q || !resp) continue;

      const clampedMarks = Math.max(0, Math.min(q.maxMarks, grade.earnedMarks));
      resp.ragEvaluation = {
        isEvaluated: true,
        earnedMarks: clampedMarks,
        similarityScore: q.maxMarks > 0 ? Math.round((clampedMarks / q.maxMarks) * 100) : 0,
        feedback: grade.feedback ?? resp.ragEvaluation?.feedback ?? 'Evaluated by Rezulter',
        evaluatedAt: now
      };
      await resp.save();
    }

    const totalPossibleMarks = questions.reduce((sum, q) => sum + (q.maxMarks || 0), 0);
    const totalScore = responses.reduce((sum, r) => sum + (r.ragEvaluation?.earnedMarks ?? 0), 0);
    const hasPendingDescriptive = responses.some(
      r => r.questionType === 'descriptive' && !r.ragEvaluation?.isEvaluated
    );

    const passingThreshold = assessment.passingThreshold ?? 40;
    const percentage = totalPossibleMarks > 0 ? Math.round((totalScore / totalPossibleMarks) * 100) : 0;
    const newStatus = result.terminatedForProctoring
      ? 'FAILED'
      : hasPendingDescriptive
        ? 'PENDING'
        : percentage >= passingThreshold
          ? 'PASSED'
          : 'FAILED';

    result.score = totalScore;
    result.status = newStatus;
    result.humanVerified = true;
    result.humanVerifiedAt = now;
    await result.save();

    await this.notificationService.createNotification({
      recipientId: candidateUserId,
      recipientType: 'CANDIDATE',
      title: 'Assessment Graded',
      message: `Your submission for "${assessment.title}" has been graded (${newStatus}: ${totalScore}/${totalPossibleMarks}).`,
      type: 'RESULT_RELEASED',
      relatedType: 'EXAM',
      relatedId: assessmentId,
    }).catch(() => {});

    return {
      score: totalScore,
      totalPossibleMarks,
      percentage,
      status: newStatus
    };
  }

  async autoEvaluateSubmissionWithRag(assessmentId: string, rezulterId: string, candidateUserId: string) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) throw new Error('Assessment not found');
    if (assessment.rezulterId.toString() !== rezulterId) {
      throw new Error('Unauthorized to grade this submission');
    }

    const result = await this.assessmentResultRepository.findByAssessmentAndUser(assessmentId, candidateUserId);
    if (!result || result.status === 'IN_PROGRESS') {
      throw new Error('Completed submission not found');
    }

    const questions = await this.questionRepository.findByAssessmentId(assessmentId);
    const questionMap = new Map(questions.map(q => [q._id.toString(), q]));
    const responses = await this.userResponseRepository.findByAssessmentAndUser(assessmentId, candidateUserId);
    const now = new Date();

    for (const resp of responses) {
      if (resp.questionType !== 'descriptive') continue;
      const q = questionMap.get(resp.questionId.toString());
      if (!q) continue;

      const ragOut = await this.ragEvaluationService.evaluateDescriptiveAnswer({
        questionText: q.questionText,
        studentAnswer: resp.userDescriptiveAnswer || '',
        referenceAnswer: q.referenceAnswer,
        ragContext: q.ragContext,
        maxMarks: q.maxMarks,
        similarityThreshold: q.similarityThreshold,
      });

      resp.ragEvaluation = {
        isEvaluated: true,
        earnedMarks: ragOut.earnedMarks,
        similarityScore: ragOut.similarityScore,
        feedback: ragOut.feedback,
        evaluatedAt: now,
      };
      await resp.save();
    }

    const totalPossibleMarks = questions.reduce((sum, q) => sum + (q.maxMarks || 0), 0);
    const totalScore = responses.reduce((sum, r) => sum + (r.ragEvaluation?.earnedMarks ?? 0), 0);
    const percentage = totalPossibleMarks > 0 ? Math.round((totalScore / totalPossibleMarks) * 100) : 0;

    // AI/RAG auto-grading populates suggested scores & feedback, but keeps status PENDING until human verification
    result.score = totalScore;
    result.status = result.terminatedForProctoring ? 'FAILED' : 'PENDING';
    result.aiAutoGraded = true;
    result.humanVerified = false;
    result.humanVerifiedAt = undefined;
    await result.save();

    return { score: totalScore, totalPossibleMarks, percentage, status: result.status };
  }

  async deleteAssessment(assessmentId: string, rezulterId: string) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }

    if (assessment.rezulterId.toString() !== rezulterId) {
      throw new Error('Unauthorized to delete this assessment');
    }

    // Delete questions, results, and assessment
    await (this.questionRepository as any).model.deleteMany({ assessmentId });
    await (this.assessmentResultRepository as any).model.deleteMany({ assessmentId });
    await (this.userResponseRepository as any).model.deleteMany({ assessmentId });
    await (this.assessmentRepository as any).model.findByIdAndDelete(assessmentId);

    return { success: true };
  }

  private async finalizeTimedOutAttempt(
    assessment: IAssessment,
    attempt: IAssessmentResult,
    userId: string,
    now: Date = new Date(),
    elapsedSeconds?: number
  ) {
    const startedAt = attempt.startedAt ? new Date(attempt.startedAt) : now;
    const totalDurationSeconds = (assessment.durationInMinutes || 30) * 60;
    const finalElapsed = elapsedSeconds ?? Math.max(totalDurationSeconds, Math.floor((now.getTime() - startedAt.getTime()) / 1000));

    attempt.score = 0;
    attempt.status = 'FAILED';
    attempt.submittedAt = now;
    attempt.timeSpentSeconds = finalElapsed;
    await attempt.save();

    if (assessment.rezulterId) {
      await this.rezulterRepository.addCandidateToWorkspace(
        assessment.rezulterId,
        new Types.ObjectId(userId)
      );
      await this.notificationService.createNotification({
        recipientId: assessment.rezulterId.toString(),
        recipientType: 'REZULTER',
        title: 'Assessment Timed Out',
        message: `A candidate's attempt for "${assessment.title}" exceeded the time limit and was marked FAILED.`,
        type: 'EXAM_SUBMITTED',
        relatedType: 'EXAM',
        relatedId: assessment._id.toString(),
      }).catch(() => {});
    }

    return attempt;
  }

  /**
   * For Candidates: List assessments visible to this candidate
   * (public active assessments, active assessments from linked rezulters, or already attempted assessments)
   */
  async getAvailableAssessmentsForCandidate(userId: string) {
    const candidateObjectId = new Types.ObjectId(userId);
    const now = new Date();

    // Auto-finalize any expired IN_PROGRESS attempts for this candidate
    const inProgressAttempts = await (this.assessmentResultRepository as any).model
      .find({ userId: candidateObjectId, status: 'IN_PROGRESS' })
      .populate('assessmentId');

    for (const attempt of inProgressAttempts) {
      const assess = attempt.assessmentId as IAssessment | null;
      if (!assess || !attempt.startedAt) continue;
      const expiryTime = new Date(attempt.startedAt).getTime() + ((assess.durationInMinutes || 30) * 60_000);
      if (now.getTime() >= expiryTime) {
        await this.finalizeTimedOutAttempt(assess, attempt, userId, now);
      }
    }

    const [results, linkedRezulters] = await Promise.all([
      this.assessmentResultRepository.findByUser(userId),
      this.rezulterRepository.findByCandidateId(candidateObjectId)
    ]);

    const resultMap = new Map(results.map(r => [r.assessmentId?._id?.toString() || (r.assessmentId as any)?.toString(), r]));
    const linkedRezulterIds = linkedRezulters.map(r => r._id);
    const attemptedAssessmentIds = results
      .map(r => r.assessmentId?._id || r.assessmentId)
      .filter(Boolean);

    const activeAccessConditions: Record<string, unknown>[] = [{ isRestrictedOthers: false }];
    if (linkedRezulterIds.length > 0) {
      activeAccessConditions.push({ rezulterId: { $in: linkedRezulterIds } });
    }

    const visibilityConditions: Record<string, unknown>[] = [
      { status: { $in: ['active', 'scheduled'] }, $or: activeAccessConditions }
    ];
    if (attemptedAssessmentIds.length > 0) {
      visibilityConditions.push({ _id: { $in: attemptedAssessmentIds } });
    }

    const assessments = await (this.assessmentRepository as any).model.find({
      $or: visibilityConditions
    }).populate('rezulterId', 'name email').sort({ createdAt: -1 });

    return assessments.map((assessment: any) => {
      const result = resultMap.get(assessment._id.toString());
      const showResult = assessment.isImmediateResult ?? true;
      return {
        _id: assessment._id,
        title: assessment.title,
        description: assessment.description,
        durationInMinutes: assessment.durationInMinutes,
        passingThreshold: assessment.passingThreshold ?? 40,
        scheduledStartTime: assessment.scheduledStartTime,
        scheduledEndTime: assessment.scheduledEndTime,
        inviteToken: assessment.inviteToken,
        rezulter: assessment.rezulterId ? assessment.rezulterId.name : 'Rezult Admin',
        status: assessment.status,
        hasAttempted: !!result,
        score: result && showResult ? result.score : null,
        resultStatus: result ? (showResult ? result.status : 'PENDING') : null,
        submittedAt: result ? result.submittedAt : null,
        createdAt: assessment.createdAt
      };
    });
  }

  private assertAssessmentAccessibleNow(assessment: IAssessment, now: Date = new Date()) {
    if (assessment.status === 'draft') {
      throw new Error('This assessment is currently a draft and not open for candidates');
    }
    if (assessment.status === 'completed') {
      throw new Error('This assessment has already been completed');
    }
    if (assessment.scheduledStartTime && now < new Date(assessment.scheduledStartTime)) {
      throw new Error(`This assessment is scheduled to start at ${new Date(assessment.scheduledStartTime).toLocaleString()}`);
    }
    if (assessment.scheduledEndTime && now > new Date(assessment.scheduledEndTime)) {
      throw new Error('The scheduled window for this assessment has closed');
    }
  }

  /**
   * Join assessment by invite token and link candidate to the assessment's Rezulter
   */
  async getAssessmentByInviteToken(token: string, userId?: string) {
    const assessment = await (this.assessmentRepository as any).model.findOne({
      inviteToken: token.trim().toUpperCase()
    });
    if (!assessment) {
      return null;
    }

    this.assertAssessmentAccessibleNow(assessment);

    if (userId && assessment.rezulterId) {
      await this.rezulterRepository.addCandidateToWorkspace(
        assessment.rezulterId,
        new Types.ObjectId(userId)
      );
    }

    return assessment;
  }

  /**
   * For Candidates: Get assessment details & sanitized questions for taking the test
   * (Strips correct answer flags and correct values so student cannot inspect payload)
   */
  async getAssessmentForTaking(assessmentId: string, userId: string) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }

    // Check if already submitted
    let attempt = await this.assessmentResultRepository.findByAssessmentAndUser(assessmentId, userId);
    if (attempt && attempt.status !== 'IN_PROGRESS') {
      return {
        alreadySubmitted: true,
        result: attempt
      };
    }

    const now = new Date();
    this.assertAssessmentAccessibleNow(assessment, now);

    // Create server-side attempt record on first load so timer cannot be reset on refresh
    if (!attempt) {
      attempt = await this.assessmentResultRepository.create({
        assessmentId: new Types.ObjectId(assessmentId),
        userId: new Types.ObjectId(userId),
        score: 0,
        status: 'IN_PROGRESS',
        startedAt: now
      });
    }

    const startedAt = attempt.startedAt ? new Date(attempt.startedAt) : now;
    const totalDurationSeconds = (assessment.durationInMinutes || 30) * 60;
    const elapsedSeconds = Math.floor((now.getTime() - startedAt.getTime()) / 1000);
    const remainingSeconds = Math.max(0, totalDurationSeconds - elapsedSeconds);

    if (remainingSeconds <= 0) {
      const finalized = await this.finalizeTimedOutAttempt(assessment, attempt, userId, now, elapsedSeconds);
      return {
        alreadySubmitted: true,
        result: finalized
      };
    }

    const rawQuestions = await this.questionRepository.findByAssessmentId(assessmentId);
    const orderedQuestions = assessment.isQuestionsInOrder
      ? rawQuestions
      : [...rawQuestions].sort(() => Math.random() - 0.5);

    // Sanitize questions - DO NOT send `isAnswer`, `correctOneWordAnswer`, or `referenceAnswer`
    const sanitizedQuestions = orderedQuestions.map(q => ({
      _id: q._id,
      questionType: q.questionType,
      questionText: q.questionText,
      maxMarks: q.maxMarks,
      displayOptions: q.displayOptions?.map(opt => ({
        _id: (opt as any)._id,
        optText: opt.optText
      }))
    }));

    return {
      alreadySubmitted: false,
      remainingSeconds,
      startedAt,
      assessment: {
        _id: assessment._id,
        title: assessment.title,
        description: assessment.description,
        durationInMinutes: assessment.durationInMinutes,
        passingThreshold: assessment.passingThreshold ?? 40,
        isQuestionsInOrder: assessment.isQuestionsInOrder,
        isImmediateResult: assessment.isImmediateResult,
        lockdownBrowser: assessment.lockdownBrowser ?? false
      },
      questions: sanitizedQuestions
    };
  }

  /**
   * Candidate submits their assessment answers
   * Automatically evaluates MCQ & One-Word questions and calculates total score
   */
  async submitAssessment(assessmentId: string, userId: string, submission: SubmitAssessmentDTO) {
    const assessment = await this.assessmentRepository.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }

    // Check if already submitted
    const existingResult = await this.assessmentResultRepository.findByAssessmentAndUser(assessmentId, userId);
    if (existingResult && existingResult.status !== 'IN_PROGRESS') {
      return existingResult;
    }

    const now = new Date();
    const startedAt = existingResult?.startedAt ? new Date(existingResult.startedAt) : now;
    const serverElapsedSeconds = existingResult?.startedAt
      ? Math.max(0, Math.floor((now.getTime() - startedAt.getTime()) / 1000))
      : (submission.timeSpentSeconds ?? 0);

    const maxAllowedSeconds = (assessment.durationInMinutes * 60) + 120; // 2-minute network grace window
    const questions = await this.questionRepository.findByAssessmentId(assessmentId);

    if (existingResult?.startedAt && serverElapsedSeconds > maxAllowedSeconds) {
      const finalized = await this.finalizeTimedOutAttempt(assessment, existingResult, userId, now, serverElapsedSeconds);
      const totalPossibleMarks = questions.reduce((sum, q) => sum + (q.maxMarks || 0), 0);
      const isImmediateResult = assessment.isImmediateResult ?? true;
      return {
        resultId: finalized._id,
        isImmediateResult,
        score: isImmediateResult ? 0 : null,
        totalPossibleMarks: isImmediateResult ? totalPossibleMarks : null,
        percentage: isImmediateResult ? 0 : null,
        status: 'FAILED' as const,
        submittedAt: now,
        timeExceeded: true
      };
    }

    const questionMap = new Map(questions.map(q => [q._id.toString(), q]));

    let totalScore = 0;
    let totalPossibleScore = 0;
    let hasDescriptiveQuestions = false;
    const userResponsesData: Partial<IUserResponse>[] = [];

    for (const answer of submission.answers) {
      const q = questionMap.get(answer.questionId);
      if (!q) continue;

      totalPossibleScore += q.maxMarks;
      let earnedMarks = 0;
      let isEvaluated = q.questionType !== 'descriptive';
      let similarityScore = 0;
      let feedback = '';

      if (q.questionType === 'mcq') {
        const correctOptions = (q.displayOptions || []).filter(opt => opt.isAnswer).map(opt => opt.optText.trim());
        const userSelected = (answer.userMCQAnswer || []).map(a => a.trim());

        const isCorrect = correctOptions.length === userSelected.length &&
          correctOptions.every(opt => userSelected.includes(opt));

        if (isCorrect) {
          earnedMarks = q.maxMarks;
          similarityScore = 100;
        }
        feedback = earnedMarks > 0 ? 'Correct answer' : 'Incorrect answer';
      } else if (q.questionType === 'one_word') {
        const correctAnswer = (q.correctOneWordAnswer || '').trim().toLowerCase();
        const userAns = (answer.userOneWordAnswer || '').trim().toLowerCase();

        if (correctAnswer && userAns && correctAnswer === userAns) {
          earnedMarks = q.maxMarks;
          similarityScore = 100;
        }
        feedback = earnedMarks > 0 ? 'Correct answer' : 'Incorrect answer';
      } else if (q.questionType === 'descriptive') {
        if (q.referenceAnswer || q.ragContext) {
          const ragOut = await this.ragEvaluationService.evaluateDescriptiveAnswer({
            questionText: q.questionText,
            studentAnswer: answer.userDescriptiveAnswer || '',
            referenceAnswer: q.referenceAnswer,
            ragContext: q.ragContext,
            maxMarks: q.maxMarks,
            similarityThreshold: q.similarityThreshold,
          });
          earnedMarks = ragOut.earnedMarks;
          similarityScore = ragOut.similarityScore;
          feedback = ragOut.feedback;
          isEvaluated = true;
        } else {
          hasDescriptiveQuestions = true;
          feedback = 'Pending manual evaluation';
        }
      }

      totalScore += earnedMarks;

      userResponsesData.push({
        assessmentId: new Types.ObjectId(assessmentId),
        userId: new Types.ObjectId(userId),
        questionId: q._id as any,
        questionType: q.questionType,
        startedAt,
        submittedAt: now,
        userMCQAnswer: answer.userMCQAnswer || [],
        userOneWordAnswer: answer.userOneWordAnswer,
        userDescriptiveAnswer: answer.userDescriptiveAnswer,
        ragEvaluation: {
          isEvaluated,
          earnedMarks,
          similarityScore,
          feedback,
          evaluatedAt: now
        }
      });
    }

    // Save individual user responses
    await this.userResponseRepository.insertMany(userResponsesData);

    const passingThreshold = assessment.passingThreshold ?? 40;
    const percentage = totalPossibleScore > 0 ? Math.round((totalScore / totalPossibleScore) * 100) : 0;
    const terminatedForProctoring = Boolean(submission.terminatedForProctoring);
    const status = terminatedForProctoring
      ? 'FAILED'
      : hasDescriptiveQuestions
        ? 'PENDING'
        : (percentage >= passingThreshold ? 'PASSED' : 'FAILED');

    let savedResult: IAssessmentResult;
    if (existingResult) {
      existingResult.score = totalScore;
      existingResult.status = status;
      existingResult.submittedAt = now;
      existingResult.timeSpentSeconds = serverElapsedSeconds;
      existingResult.tabSwitches = submission.tabSwitches ?? 0;
      existingResult.proctoringStrikes = submission.proctoringStrikes ?? 0;
      existingResult.proctoringViolations = submission.proctoringViolations ?? [];
      existingResult.terminatedForProctoring = terminatedForProctoring;
      savedResult = await existingResult.save();
    } else {
      savedResult = await this.assessmentResultRepository.create({
        assessmentId: new Types.ObjectId(assessmentId),
        userId: new Types.ObjectId(userId),
        score: totalScore,
        status,
        startedAt,
        submittedAt: now,
        timeSpentSeconds: serverElapsedSeconds,
        tabSwitches: submission.tabSwitches ?? 0,
        proctoringStrikes: submission.proctoringStrikes ?? 0,
        proctoringViolations: submission.proctoringViolations ?? [],
        terminatedForProctoring
      });
    }

    // Ensure the candidate is linked to the assessment's Rezulter workspace
    if (assessment.rezulterId) {
      await this.rezulterRepository.addCandidateToWorkspace(
        assessment.rezulterId,
        new Types.ObjectId(userId)
      );
      await this.notificationService.createNotification({
        recipientId: assessment.rezulterId.toString(),
        recipientType: 'REZULTER',
        title: 'New Assessment Submission',
        message: `A candidate submitted "${assessment.title}" (${status}).`,
        type: 'EXAM_SUBMITTED',
        relatedType: 'EXAM',
        relatedId: assessmentId,
      }).catch(() => {});
    }

    const isImmediateResult = assessment.isImmediateResult ?? true;

    return {
      resultId: savedResult._id,
      isImmediateResult,
      score: isImmediateResult ? totalScore : null,
      totalPossibleMarks: isImmediateResult ? totalPossibleScore : null,
      percentage: isImmediateResult ? percentage : null,
      status: isImmediateResult ? status : 'PENDING',
      submittedAt: now
    };
  }

  /**
   * Get Candidate Assessment Result with detailed Question Breakdown
   */
  async getCandidateAssessmentResult(assessmentId: string, userId: string) {
    const result = await this.assessmentResultRepository.findByAssessmentAndUser(assessmentId, userId);
    if (!result || result.status === 'IN_PROGRESS') {
      throw new Error('Result not found for this assessment');
    }

    const assessment = await this.assessmentRepository.findById(assessmentId);
    const isImmediateResult = assessment?.isImmediateResult ?? true;

    if (!isImmediateResult) {
      return {
        assessmentTitle: assessment?.title || 'Assessment',
        durationInMinutes: assessment?.durationInMinutes,
        isImmediateResult: false,
        score: null,
        totalPossibleMarks: null,
        percentage: null,
        status: 'PENDING' as const,
        proctoringStrikes: result.proctoringStrikes ?? 0,
        proctoringViolations: result.proctoringViolations ?? [],
        terminatedForProctoring: result.terminatedForProctoring ?? false,
        submittedAt: result.submittedAt,
        review: []
      };
    }

    const questions = await this.questionRepository.findByAssessmentId(assessmentId);
    const responses = await this.userResponseRepository.findByAssessmentAndUser(assessmentId, userId);
    const responseMap = new Map(responses.map(r => [r.questionId.toString(), r]));

    const totalPossibleMarks = questions.reduce((sum, q) => sum + (q.maxMarks || 0), 0);
    const percentage = totalPossibleMarks > 0 ? Math.round((result.score / totalPossibleMarks) * 100) : 0;

    const review = questions.map(q => {
      const resp = responseMap.get(q._id.toString());
      return {
        questionId: q._id,
        questionText: q.questionText,
        questionType: q.questionType,
        maxMarks: q.maxMarks,
        earnedMarks: resp?.ragEvaluation?.earnedMarks ?? 0,
        options: q.displayOptions?.map(opt => ({
          optText: opt.optText,
          isCorrect: opt.isAnswer
        })),
        correctOneWordAnswer: q.correctOneWordAnswer,
        referenceAnswer: q.referenceAnswer,
        userMCQAnswer: resp?.userMCQAnswer || [],
        userOneWordAnswer: resp?.userOneWordAnswer || '',
        userDescriptiveAnswer: resp?.userDescriptiveAnswer || '',
        feedback: resp?.ragEvaluation?.feedback || ''
      };
    });

    return {
      assessmentTitle: assessment?.title || 'Assessment',
      durationInMinutes: assessment?.durationInMinutes,
      isImmediateResult: true,
      score: result.score,
      totalPossibleMarks,
      percentage,
      status: result.status,
      proctoringStrikes: result.proctoringStrikes ?? 0,
      proctoringViolations: result.proctoringViolations ?? [],
      terminatedForProctoring: result.terminatedForProctoring ?? false,
      aiAutoGraded: result.aiAutoGraded ?? false,
      humanVerified: result.humanVerified ?? false,
      humanVerifiedAt: result.humanVerifiedAt,
      submittedAt: result.submittedAt,
      review
    };
  }
}
