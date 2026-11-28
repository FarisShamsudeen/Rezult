import crypto from 'crypto';
import { Types } from 'mongoose';
import { Subscription } from '../models/Subscription';
import { Rezulter } from '../models/Rezulter';
import { NotificationService } from './NotificationService';

export class SubscriptionService {
  private notificationService = new NotificationService();

  async getActiveSubscription(rezulterId: string) {
    const now = new Date();
    const activeMonthly = await Subscription.findOne({
      rezulterId: new Types.ObjectId(rezulterId),
      type: 'perMonth',
      isPaid: true,
      status: 'ACTIVE',
      renewsAt: { $gt: now },
    }).sort({ createdAt: -1 });

    if (activeMonthly) return activeMonthly;

    const activeCredit = await Subscription.findOne({
      rezulterId: new Types.ObjectId(rezulterId),
      type: 'perAssessment',
      isPaid: true,
      status: 'ACTIVE',
      remainingCredits: { $gt: 0 },
    }).sort({ createdAt: -1 });

    return activeCredit;
  }

  async getHistory(rezulterId: string) {
    return await Subscription.find({
      rezulterId: new Types.ObjectId(rezulterId),
    }).sort({ createdAt: -1 }).limit(20);
  }

  async checkout(rezulterId: string, type: 'perAssessment' | 'perMonth') {
    const now = new Date();
    const renewsAt = type === 'perMonth'
      ? new Date(now.getTime() + 28 * 24 * 60 * 60 * 1000)
      : new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);

    const amountPaid = type === 'perMonth' ? 95 : 5;
    const paymentRef = `PAY-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const sub = await Subscription.create({
      rezulterId: new Types.ObjectId(rezulterId),
      startedAt: now,
      renewsAt,
      isPaid: true,
      type,
      amountPaid,
      paymentRef,
      remainingCredits: type === 'perAssessment' ? 1 : 0,
      status: 'ACTIVE',
    });

    await Rezulter.findByIdAndUpdate(rezulterId, { subscriptionId: sub._id });

    await this.notificationService.createNotification({
      recipientId: rezulterId,
      recipientType: 'REZULTER',
      title: 'Subscription Activated',
      message: `Your ${type === 'perMonth' ? 'Monthly Pro' : 'Per-Assessment'} plan ($${amountPaid}) is now active.`,
      type: 'SUBSCRIPTION_ACTIVE',
    }).catch(() => {});

    return sub;
  }

  async consumeCreditIfNeeded(rezulterId: string): Promise<boolean> {
    const active = await this.getActiveSubscription(rezulterId);
    if (!active) return false;

    if (active.type === 'perAssessment') {
      active.remainingCredits = Math.max(0, active.remainingCredits - 1);
      if (active.remainingCredits === 0) {
        active.status = 'EXPIRED';
      }
      await active.save();
    }
    return true;
  }
}
