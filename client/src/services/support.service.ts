import { api } from './api';

export type TicketStatus = 'PENDING' | 'IN_PROGRESS' | 'RESOLVED';
export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface TicketMessageItem {
  _id?: string;
  senderId: string;
  senderRole: 'candidate' | 'rezulter' | 'super_admin';
  senderName: string;
  text: string;
  createdAt: string;
}

export interface SupportTicketItem {
  _id: string;
  ticketCode: string;
  reporterId: string;
  reporterRole: 'candidate' | 'rezulter';
  reporterName: string;
  reporterEmail: string;
  targetRole: 'rezulter' | 'super_admin';
  targetRezulterId?: string;
  category: string;
  priority: TicketPriority;
  title: string;
  description: string;
  status: TicketStatus;
  messages: TicketMessageItem[];
  createdAt: string;
  updatedAt: string;
}

export const supportService = {
  createTicket: async (data: {
    title: string;
    description: string;
    category?: string;
    priority?: TicketPriority;
    targetRole?: 'rezulter' | 'super_admin';
    targetRezulterId?: string;
  }) => {
    const response = await api.post('/support', data);
    return response.data;
  },

  getMyTickets: async (params?: { status?: string; search?: string }) => {
    const response = await api.get('/support/my', { params });
    return response.data;
  },

  getRezulterInbox: async (params?: { status?: string; search?: string }) => {
    const response = await api.get('/support/rezulter-inbox', { params });
    return response.data;
  },

  getAllTickets: async (params?: { reporterRole?: string; status?: string; search?: string }) => {
    const response = await api.get('/support/all', { params });
    return response.data;
  },

  updateStatus: async (id: string, status: TicketStatus) => {
    const response = await api.patch(`/support/${id}/status`, { status });
    return response.data;
  },

  addMessage: async (id: string, text: string) => {
    const response = await api.post(`/support/${id}/messages`, { text });
    return response.data;
  },
};
