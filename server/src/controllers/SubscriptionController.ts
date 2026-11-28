import { Request, Response } from 'express';
import { z } from 'zod';
import { SubscriptionService } from '../services/SubscriptionService';
import { sendResponse } from '../utils/responseHandler';
import { StatusCode } from '../enums';

const checkoutSchema = z.object({
  type: z.enum(['perAssessment', 'perMonth']),
});

export class SubscriptionController {
  constructor(private subscriptionService: SubscriptionService) {}

  getMySubscription = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const [active, history] = await Promise.all([
        this.subscriptionService.getActiveSubscription(user.id),
        this.subscriptionService.getHistory(user.id),
      ]);
      sendResponse(res, StatusCode.OK, true, { active, hasPremiumAccess: Boolean(active), history });
    } catch (error: unknown) {
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, error instanceof Error ? error.message : 'Failed to fetch subscription');
    }
  };

  checkout = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const { type } = checkoutSchema.parse(req.body);
      const sub = await this.subscriptionService.checkout(user.id, type);
      sendResponse(res, StatusCode.CREATED, true, sub, 'Subscription activated');
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        sendResponse(res, StatusCode.BAD_REQUEST, false, null, error.issues.map(e => e.message).join(', '));
      } else {
        sendResponse(res, StatusCode.BAD_REQUEST, false, null, error instanceof Error ? error.message : 'Checkout failed');
      }
    }
  };
}
