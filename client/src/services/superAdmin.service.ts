import { api } from './api';

export interface DashboardStats {
  totalRezulters: number;
  activeRezulters?: number;
  totalCandidates: number;
  activeCandidates?: number;
  totalAssessments: number;
  assessmentsThisMonth?: number;
  liveAssessments: Array<{
    id: string;
    name: string;
    rezulterName: string;
    activeUsers: number;
    status: string;
  }>;
}

export interface SuperAdminAssessmentItem {
  id: string;
  title: string;
  description: string;
  inviteToken: string;
  durationInMinutes: number;
  passingThreshold: number;
  status: 'draft' | 'scheduled' | 'active' | 'completed';
  rezulterName: string;
  rezulterEmail: string;
  candidatesCount: number;
  createdAt: string;
}

export const superAdminService = {
  getDashboardStats: async () => {
    const response = await api.get('/super-admin/dashboard');
    return response.data;
  },

  getAllAssessments: async (params?: { page?: number; limit?: number; search?: string; status?: string }) => {
    const response = await api.get('/super-admin/assessments', { params });
    return response.data;
  },

  deleteAssessment: async (id: string) => {
    const response = await api.delete(`/super-admin/assessments/${id}`);
    return response.data;
  },
};
