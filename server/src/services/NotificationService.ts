import { Types } from 'mongoose';
import { Notification } from '../models/Notification';
import { emitToUser } from '../socket';

export class NotificationService {
  async createNotification(data: {
    recipientId?: string;
    recipientType: 'CANDIDATE' | 'REZULTER' | 'SUPER_ADMIN';
    title: string;
    message: string;
    type: string;
    isActionRequired?: boolean;
    relatedType?: string;
    relatedId?: string;
  }) {
    const notification = await Notification.create({
      recipientId: data.recipientId ? new Types.ObjectId(data.recipientId) : undefined,
      recipientType: data.recipientType,
      title: data.title,
      message: data.message,
      type: data.type,
      isActionRequired: data.isActionRequired ?? false,
      relatedType: data.relatedType,
      relatedId: data.relatedId ? new Types.ObjectId(data.relatedId) : undefined,
      isRead: false,
    });

    if (data.recipientId) {
      emitToUser(data.recipientId, 'notification:new', notification);
    }
    return notification;
  }

  async getForUser(userId: string, role: string) {
    const recipientType = role.toUpperCase() as 'CANDIDATE' | 'REZULTER' | 'SUPER_ADMIN';
    const query = {
      recipientType,
      $or: [
        { recipientId: new Types.ObjectId(userId) },
        { recipientId: { $exists: false } },
        { recipientId: null },
      ],
    };

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(query).sort({ createdAt: -1 }).limit(30),
      Notification.countDocuments({ ...query, isRead: false }),
    ]);

    return { notifications, unreadCount };
  }

  async markAsRead(notificationId: string, userId: string) {
    const updated = await Notification.findOneAndUpdate(
      {
        _id: new Types.ObjectId(notificationId),
        $or: [{ recipientId: new Types.ObjectId(userId) }, { recipientId: null }],
      },
      { $set: { isRead: true } },
      { new: true }
    );
    return updated;
  }

  async markAllAsRead(userId: string, role: string) {
    const recipientType = role.toUpperCase() as 'CANDIDATE' | 'REZULTER' | 'SUPER_ADMIN';
    await Notification.updateMany(
      {
        recipientType,
        isRead: false,
        $or: [{ recipientId: new Types.ObjectId(userId) }, { recipientId: null }],
      },
      { $set: { isRead: true } }
    );
    return { success: true };
  }
}
