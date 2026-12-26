import { Types } from 'mongoose';
import { ChatMessage } from '../models/ChatMessage';
import { Candidate } from '../models/Candidate';
import { Rezulter } from '../models/Rezulter';
import { UserRole } from '../enums';
import { emitToUser } from '../socket';
import { NotificationService } from './NotificationService';

export class ChatService {
  private notificationService = new NotificationService();

  async getContacts(userId: string, role: string) {
    if (role === UserRole.CANDIDATE) {
      const rezulters = await Rezulter.find({
        candidateIds: new Types.ObjectId(userId),
      }).select('name email isActive profileImage');
      return rezulters.map((r) => ({
        id: r._id.toString(),
        name: r.name,
        email: r.email,
        profileImage: r.profileImage,
        role: 'rezulter' as const,
      }));
    }

    if (role === UserRole.REZULTER) {
      const rezulter = await Rezulter.findById(userId).select('candidateIds');
      const ids = rezulter?.candidateIds || [];
      if (ids.length === 0) return [];
      const candidates = await Candidate.find({ _id: { $in: ids } }).select('name email isActive profileImage');
      return candidates.map((c) => ({
        id: c._id.toString(),
        name: c.name,
        email: c.email,
        profileImage: c.profileImage,
        role: 'candidate' as const,
      }));
    }

    return [];
  }

  async getMessages(userId: string, peerId: string) {
    const me = new Types.ObjectId(userId);
    const peer = new Types.ObjectId(peerId);

    return await ChatMessage.find({
      $or: [
        { fromId: me, toId: peer },
        { fromId: peer, toId: me },
      ],
    })
      .sort({ createdAt: 1 })
      .limit(200);
  }

  async sendMessage(userId: string, role: string, peerId: string, messageText: string) {
    const trimmed = messageText.trim();
    if (!trimmed) {
      throw new Error('Message cannot be empty');
    }

    const fromModel: 'Candidate' | 'Rezulter' = role === UserRole.CANDIDATE ? 'Candidate' : 'Rezulter';
    const toModel: 'Candidate' | 'Rezulter' = fromModel === 'Candidate' ? 'Rezulter' : 'Candidate';

    const senderDoc = fromModel === 'Candidate'
      ? await Candidate.findById(userId).select('name')
      : await Rezulter.findById(userId).select('name');

    const chatMsg = await ChatMessage.create({
      fromId: new Types.ObjectId(userId),
      fromModel,
      toId: new Types.ObjectId(peerId),
      toModel,
      message: trimmed,
      msgConnectType: 'c-r',
      isEdited: false,
    });

    emitToUser(peerId, 'chat:message', chatMsg);
    emitToUser(userId, 'chat:message', chatMsg);

    await this.notificationService.createNotification({
      recipientId: peerId,
      recipientType: toModel === 'Candidate' ? 'CANDIDATE' : 'REZULTER',
      title: `New message from ${senderDoc?.name || fromModel}`,
      message: trimmed.slice(0, 80),
      type: 'CHAT_MESSAGE',
      relatedType: 'CHAT',
      relatedId: userId,
    });

    return chatMsg;
  }
}
