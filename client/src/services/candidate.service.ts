import { api } from './api';

export interface Candidate {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  profileImage?: string;
  createdAt: string;
}

export const candidateService = {
  getAll: async (params?: { page?: number; limit?: number; search?: string; isActive?: boolean; sortField?: string; sortOrder?: string }) => {
    const response = await api.get('/candidates', { params });
    return response.data;
  },

  create: async (data: any) => {
    const response = await api.post('/candidates', data);
    return response.data;
  },

  toggleStatus: async (id: string) => {
    const response = await api.patch(`/candidates/${id}/toggle-status`);
    return response.data;
  },
  
  getStats: async () => {
    const response = await api.get('/candidates/stats');
    return response.data;
  },

  getRezulterCandidates: async (params?: {
    page?: number;
    limit?: number;
    search?: string;
    isActive?: boolean;
    sortField?: string;
    sortOrder?: 'asc' | 'desc';
  }) => {
    const response = await api.get('/candidates/rezulter', { params });
    return response.data;
  },

  getMyRezulters: async () => {
    const response = await api.get('/candidates/my-rezulters');
    return response.data;
  }
};
