import { api } from './api';

export interface SubscriptionItem {
  _id: string;
  type: 'perAssessment' | 'perMonth';
  amountPaid: number;
  paymentRef: string;
  remainingCredits: number;
  status: 'ACTIVE' | 'EXPIRED';
  startedAt: string;
  renewsAt: string;
}

export const subscriptionService = {
  getMySubscription: async () => {
    const response = await api.get('/subscriptions/me');
    return response.data;
  },

  checkout: async (type: 'perAssessment' | 'perMonth') => {
    const response = await api.post('/subscriptions/checkout', { type });
    return response.data;
  },
};
