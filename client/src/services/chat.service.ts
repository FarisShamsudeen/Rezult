import { api } from './api';

export interface ChatContact {
  id: string;
  name: string;
  email: string;
  profileImage?: string;
  role: 'candidate' | 'rezulter';
}

export interface ChatMessageItem {
  _id: string;
  fromId: string;
  fromModel: 'Candidate' | 'Rezulter';
  toId: string;
  toModel: 'Candidate' | 'Rezulter';
  message: string;
  createdAt: string;
}

export const chatService = {
  getContacts: async () => {
    const response = await api.get('/chat/contacts');
    return response.data;
  },

  getMessages: async (peerId: string) => {
    const response = await api.get(`/chat/messages/${peerId}`);
    return response.data;
  },

  sendMessage: async (peerId: string, message: string) => {
    const response = await api.post(`/chat/messages/${peerId}`, { message });
    return response.data;
  },
};
