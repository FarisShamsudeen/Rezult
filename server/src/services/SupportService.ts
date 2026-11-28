import crypto from 'crypto';
import { Types } from 'mongoose';
import { SupportTicket, TicketPriority, TicketStatus } from '../models/SupportTicket';
import { Candidate } from '../models/Candidate';
import { Rezulter } from '../models/Rezulter';
import { UserRole } from '../enums';

export class SupportService {
  private async getUserInfo(userId: string, role: string) {
    const doc = role === UserRole.CANDIDATE
      ? await Candidate.findById(userId).select('name email')
      : await Rezulter.findById(userId).select('name email');
    if (!doc) throw new Error('User not found');
    return { name: doc.name, email: doc.email };
  }

  async createTicket(
    userId: string,
    role: string,
    data: {
      title: string;
      description: string;
      category?: string;
      priority?: TicketPriority;
      targetRole?: 'rezulter' | 'super_admin';
      targetRezulterId?: string;
    }
  ) {
    if (role !== UserRole.CANDIDATE && role !== UserRole.REZULTER) {
      throw new Error('Only candidates and rezulters can submit support tickets');
    }

    const user = await this.getUserInfo(userId, role);
    const ticketCode = `REP-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const ticket = await SupportTicket.create({
      ticketCode,
      reporterId: new Types.ObjectId(userId),
      reporterRole: role === UserRole.CANDIDATE ? 'candidate' : 'rezulter',
      reporterName: user.name,
      reporterEmail: user.email,
      targetRole: data.targetRezulterId ? 'rezulter' : (data.targetRole || 'super_admin'),
      targetRezulterId: data.targetRezulterId ? new Types.ObjectId(data.targetRezulterId) : undefined,
      category: data.category || 'General',
      priority: data.priority || 'MEDIUM',
      title: data.title,
      description: data.description,
      status: 'PENDING',
      messages: [
        {
          senderId: new Types.ObjectId(userId),
          senderRole: role === UserRole.CANDIDATE ? 'candidate' : 'rezulter',
          senderName: user.name,
          text: data.description,
          createdAt: new Date(),
        },
      ],
    });

    return ticket;
  }

  async getMyTickets(userId: string, options: { status?: string; search?: string }) {
    const query: Record<string, unknown> = { reporterId: new Types.ObjectId(userId) };
    if (options.status && options.status !== 'ALL') {
      query.status = options.status;
    }
    if (options.search) {
      query.$or = [
        { title: { $regex: options.search, $options: 'i' } },
        { ticketCode: { $regex: options.search, $options: 'i' } },
      ];
    }
    return await SupportTicket.find(query).sort({ updatedAt: -1 });
  }

  async getRezulterInbox(rezulterId: string, options: { status?: string; search?: string }) {
    const query: Record<string, unknown> = { targetRezulterId: new Types.ObjectId(rezulterId) };
    if (options.status && options.status !== 'ALL') {
      query.status = options.status;
    }
    if (options.search) {
      query.$or = [
        { title: { $regex: options.search, $options: 'i' } },
        { reporterName: { $regex: options.search, $options: 'i' } },
      ];
    }
    return await SupportTicket.find(query).sort({ updatedAt: -1 });
  }

  async getAllTickets(options: { reporterRole?: string; status?: string; search?: string }) {
    const query: Record<string, unknown> = {};
    if (options.reporterRole && options.reporterRole !== 'all') {
      query.reporterRole = options.reporterRole;
    }
    if (options.status && options.status !== 'ALL') {
      query.status = options.status;
    }
    if (options.search) {
      query.$or = [
        { title: { $regex: options.search, $options: 'i' } },
        { reporterName: { $regex: options.search, $options: 'i' } },
        { ticketCode: { $regex: options.search, $options: 'i' } },
      ];
    }
    return await SupportTicket.find(query).sort({ updatedAt: -1 });
  }

  async updateTicketStatus(ticketId: string, userId: string, role: string, status: TicketStatus) {
    const ticket = await SupportTicket.findById(ticketId);
    if (!ticket) throw new Error('Ticket not found');

    const isSuperAdmin = role === UserRole.SUPER_ADMIN;
    const isTargetRezulter =
      role === UserRole.REZULTER && ticket.targetRezulterId?.toString() === userId;

    if (!isSuperAdmin && !isTargetRezulter) {
      throw new Error('Unauthorized to update ticket status');
    }

    ticket.status = status;
    await ticket.save();
    return ticket;
  }

  async addMessage(ticketId: string, userId: string, role: string, text: string) {
    const ticket = await SupportTicket.findById(ticketId);
    if (!ticket) throw new Error('Ticket not found');

    const isSuperAdmin = role === UserRole.SUPER_ADMIN;
    const isReporter = ticket.reporterId.toString() === userId;
    const isTargetRezulter =
      role === UserRole.REZULTER && ticket.targetRezulterId?.toString() === userId;

    if (!isSuperAdmin && !isReporter && !isTargetRezulter) {
      throw new Error('Unauthorized to reply to this ticket');
    }

    const user = await this.getUserInfo(userId, role);
    ticket.messages.push({
      senderId: new Types.ObjectId(userId),
      senderRole: role as 'candidate' | 'rezulter' | 'super_admin',
      senderName: user.name,
      text,
      createdAt: new Date(),
    });
    await ticket.save();
    return ticket;
  }
}
