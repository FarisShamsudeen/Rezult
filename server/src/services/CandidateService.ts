import bcrypt from 'bcryptjs';
import { ICandidateRepository } from '../interfaces/repositories';
import { ICandidateService } from '../interfaces/services';
import { ICandidate } from '../models/Candidate';
import { AuthProvider } from '../enums';
import { mapToCandidateDTO } from '../dtos/user.dto';
import { Rezulter } from '../models/Rezulter';
import { Assessment } from '../models/Assessment';
import { AssessmentResult } from '../models/AssessmentResult';
import { Types } from 'mongoose';

export class CandidateService implements ICandidateService {
  #candidateRepository: ICandidateRepository;

  constructor(candidateRepository: ICandidateRepository) {
    this.#candidateRepository = candidateRepository;
  }



  async getAllCandidates(options: { page: number; limit: number; search: string; isActive?: boolean; sortField?: string; sortOrder?: 'asc' | 'desc' }) {
    const result = await this.#candidateRepository.findAll(options);
    return {
      data: result.data.map((candidate) => mapToCandidateDTO(candidate)),
      pagination: result.pagination
    };
  }

  async getAllCandidatesByRezulter(rezulterId: string, options: { page: number; limit: number; search: string }) {
    const rezulter = await Rezulter.findById(rezulterId);
    if (!rezulter) throw new Error('Rezulter not found');

    const candidateIds = rezulter.candidateIds || [];
    
    // We can use the BaseRepository findAll by passing a baseQuery with _id $in
    const baseQuery = { _id: { $in: candidateIds } };
    const result = await this.#candidateRepository.findAll(options, baseQuery);
    
    return {
      data: result.data.map((candidate) => mapToCandidateDTO(candidate)),
      pagination: result.pagination
    };
  }

  async createCandidateByAdmin(data: Record<string, unknown>) {
    const existingUser = await this.#candidateRepository.findByEmail((data.email as string));
    if (existingUser) {
      throw new Error('Email is already registered.');
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash((data.password as string), salt);
    
    const newCandidate = await this.#candidateRepository.create({
      name: (data.name as string),
      email: (data.email as string),
      passwordHash,
      isEmailVerified: true, // Auto-verified by Admin
      authProvider: AuthProvider.LOCAL
    });
    
    return { user: mapToCandidateDTO(newCandidate) };
  }

  async toggleStatus(id: string) {
    const updatedUser = await this.#candidateRepository.toggleStatus(id);
    if (!updatedUser) {
      throw new Error('Candidate not found.');
    }
    return mapToCandidateDTO(updatedUser);
  }

  async getStats() {
    return await this.#candidateRepository.getStats();
  }

  async getMyRezulters(candidateId: string) {
    const candidateObjectId = new Types.ObjectId(candidateId);
    const rezulters = await Rezulter.find({
      candidateIds: candidateObjectId
    }).select('name email isActive createdAt');

    const rezulterIds = rezulters.map(r => r._id);
    const [assessments, results] = await Promise.all([
      rezulterIds.length > 0
        ? Assessment.find({ rezulterId: { $in: rezulterIds }, status: { $in: ['active', 'scheduled'] } })
        : [],
      AssessmentResult.find({ userId: candidateObjectId, status: { $ne: 'IN_PROGRESS' } })
        .populate('assessmentId', 'rezulterId title')
        .sort({ submittedAt: -1 })
    ]);

    const upcomingMap = new Map<string, number>();
    for (const a of assessments) {
      const rId = a.rezulterId.toString();
      upcomingMap.set(rId, (upcomingMap.get(rId) || 0) + 1);
    }

    const lastResultMap = new Map<string, { score: number; status: string }>();
    for (const r of results) {
      const rId = (r.assessmentId as any)?.rezulterId?.toString();
      if (rId && !lastResultMap.has(rId)) {
        lastResultMap.set(rId, { score: r.score, status: r.status });
      }
    }

    return rezulters.map(r => {
      const id = r._id.toString();
      const last = lastResultMap.get(id);
      return {
        id,
        name: r.name,
        email: r.email,
        status: r.isActive ? 'ACTIVE' : 'SUSPENDED',
        upcomingExams: upcomingMap.get(id) || 0,
        lastResult: last ? `${last.score} pts (${last.status})` : 'No attempts',
        joinedAt: (r as any).createdAt
      };
    });
  }
}
