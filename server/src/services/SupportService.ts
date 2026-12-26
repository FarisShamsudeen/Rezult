import crypto from 'crypto';
import { Types } from 'mongoose';
import { SupportTicket, TicketPriority, TicketStatus } from '../models/SupportTicket';
import { Candidate } from '../models/Candidate';
import { Rezulter } from '../models/Rezulter';
import { UserRole } from '../enums';
import { NotificationService } from './NotificationService';

export class SupportService {
  private notificationService = new NotificationService();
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

    const targetRole = data.targetRezulterId ? 'rezulter' : (data.targetRole || 'super_admin');
    const ticket = await SupportTicket.create({
      ticketCode,
      reporterId: new Types.ObjectId(userId),
      reporterRole: role === UserRole.CANDIDATE ? 'candidate' : 'rezulter',
      reporterName: user.name,
      reporterEmail: user.email,
      targetRole,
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

    if (targetRole === 'rezulter' && data.targetRezulterId) {
      await this.notificationService.createNotification({
        recipientId: data.targetRezulterId,
        recipientType: 'REZULTER',
        title: `New Candidate Concern (${ticketCode})`,
        message: `${user.name}: ${data.title}`,
        type: 'SUPPORT_TICKET',
        relatedType: 'SUPPORT',
        relatedId: ticket._id.toString(),
      }).catch(() => {});
    } else {
      await this.notificationService.createNotification({
        recipientType: 'SUPER_ADMIN',
        title: `New Support Report (${ticketCode})`,
        message: `${user.name} (${role}): ${data.title}`,
        type: 'SUPPORT_TICKET',
        relatedType: 'SUPPORT',
        relatedId: ticket._id.toString(),
      }).catch(() => {});
    }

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

    await this.notificationService.createNotification({
      recipientId: ticket.reporterId.toString(),
      recipientType: ticket.reporterRole === 'candidate' ? 'CANDIDATE' : 'REZULTER',
      title: `Ticket ${ticket.ticketCode} Updated`,
      message: `Your report "${ticket.title}" status is now ${status.replace('_', ' ')}.`,
      type: 'SUPPORT_UPDATE',
      relatedType: 'SUPPORT',
      relatedId: ticket._id.toString(),
    }).catch(() => {});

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

    if (isReporter) {
      if (ticket.targetRole === 'rezulter' && ticket.targetRezulterId) {
        await this.notificationService.createNotification({
          recipientId: ticket.targetRezulterId.toString(),
          recipientType: 'REZULTER',
          title: `Reply on ${ticket.ticketCode}`,
          message: `${user.name}: ${text.slice(0, 80)}`,
          type: 'SUPPORT_REPLY',
          relatedType: 'SUPPORT',
          relatedId: ticket._id.toString(),
        }).catch(() => {});
      } else {
        await this.notificationService.createNotification({
          recipientType: 'SUPER_ADMIN',
          title: `Reply on ${ticket.ticketCode}`,
          message: `${user.name}: ${text.slice(0, 80)}`,
          type: 'SUPPORT_REPLY',
          relatedType: 'SUPPORT',
          relatedId: ticket._id.toString(),
        }).catch(() => {});
      }
    } else {
      await this.notificationService.createNotification({
        recipientId: ticket.reporterId.toString(),
        recipientType: ticket.reporterRole === 'candidate' ? 'CANDIDATE' : 'REZULTER',
        title: `New Reply on ${ticket.ticketCode}`,
        message: `${user.name}: ${text.slice(0, 80)}`,
        type: 'SUPPORT_REPLY',
        relatedType: 'SUPPORT',
        relatedId: ticket._id.toString(),
      }).catch(() => {});
    }

    return ticket;
  }
}
