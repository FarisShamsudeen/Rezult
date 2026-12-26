import { Rezulter } from '../models/Rezulter';
import { Candidate } from '../models/Candidate';
import { Assessment } from '../models/Assessment';
import { AssessmentResult } from '../models/AssessmentResult';
import { Question } from '../models/Question';
import { UserResponse } from '../models/UserResponse';
import { UserRole } from '../enums';

export class SuperAdminService {
  async getDashboardStats() {
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [
      totalRezulters,
      activeRezulters,
      totalCandidates,
      activeCandidates,
      totalAssessments,
      assessmentsThisMonth,
      liveAssessmentsList
    ] = await Promise.all([
      Rezulter.countDocuments({ role: UserRole.REZULTER }),
      Rezulter.countDocuments({ role: UserRole.REZULTER, isActive: true }),
      Candidate.countDocuments(),
      Candidate.countDocuments({ isActive: true }),
      Assessment.countDocuments(),
      Assessment.countDocuments({ createdAt: { $gte: startOfMonth } }),
      Assessment.find({ status: 'active' })
        .populate('rezulterId', 'name')
        .sort({ createdAt: -1 })
        .limit(10)
    ]);

    const liveIds = liveAssessmentsList.map(a => a._id);
    const activeCounts = await AssessmentResult.aggregate([
      { $match: { assessmentId: { $in: liveIds }, status: 'IN_PROGRESS' } },
      { $group: { _id: '$assessmentId', count: { $sum: 1 } } }
    ]);
    const activeCountMap = new Map(activeCounts.map(c => [c._id.toString(), c.count]));

    const liveAssessments = liveAssessmentsList.map(a => ({
      id: a._id,
      name: a.title,
      rezulterName: (a.rezulterId as any)?.name || 'Unknown',
      activeUsers: activeCountMap.get(a._id.toString()) || 0,
      status: a.status
    }));

    return {
      totalRezulters,
      activeRezulters,
      totalCandidates,
      activeCandidates,
      totalAssessments,
      assessmentsThisMonth,
      liveAssessments
    };
  }

  async getAllAssessments(options: { page: number; limit: number; search: string; status?: string }) {
    const { page, limit, search, status } = options;
    const query: Record<string, unknown> = {};

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { inviteToken: { $regex: search, $options: 'i' } }
      ];
    }

    if (status && status !== 'ALL') {
      query.status = status.toLowerCase();
    }

    const skip = (page - 1) * limit;

    const [assessments, totalItems] = await Promise.all([
      Assessment.find(query)
        .populate('rezulterId', 'name email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Assessment.countDocuments(query)
    ]);

    const assessmentIds = assessments.map(a => a._id);
    const submissionCounts = await AssessmentResult.aggregate([
      { $match: { assessmentId: { $in: assessmentIds }, status: { $ne: 'IN_PROGRESS' } } },
      { $group: { _id: '$assessmentId', count: { $sum: 1 } } }
    ]);
    const countMap = new Map(submissionCounts.map(c => [c._id.toString(), c.count]));

    const data = assessments.map(a => ({
      id: a._id.toString(),
      title: a.title,
      description: a.description || '',
      inviteToken: a.inviteToken,
      durationInMinutes: a.durationInMinutes,
      passingThreshold: a.passingThreshold ?? 40,
      status: a.status,
      rezulterName: (a.rezulterId as any)?.name || 'Unknown',
      rezulterEmail: (a.rezulterId as any)?.email || '',
      candidatesCount: countMap.get(a._id.toString()) || 0,
      createdAt: (a as any).createdAt
    }));

    return {
      data,
      pagination: {
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
        currentPage: page,
        pageSize: limit
      }
    };
  }

  async deleteAssessment(assessmentId: string) {
    const assessment = await Assessment.findById(assessmentId);
    if (!assessment) {
      throw new Error('Assessment not found');
    }

    await Promise.all([
      Question.deleteMany({ assessmentId }),
      AssessmentResult.deleteMany({ assessmentId }),
      UserResponse.deleteMany({ assessmentId }),
      Assessment.findByIdAndDelete(assessmentId)
    ]);

    return { success: true };
  }
}
