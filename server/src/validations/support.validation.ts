import { z } from 'zod';

export const createTicketSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters'),
  description: z.string().trim().min(5, 'Description must be at least 5 characters'),
  category: z.string().trim().optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
  targetRole: z.enum(['rezulter', 'super_admin']).optional(),
  targetRezulterId: z.string().optional(),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum(['PENDING', 'IN_PROGRESS', 'RESOLVED']),
});

export const addTicketMessageSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty'),
});
