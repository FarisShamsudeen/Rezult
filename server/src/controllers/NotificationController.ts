import { Request, Response } from 'express';
import { NotificationService } from '../services/NotificationService';
import { sendResponse } from '../utils/responseHandler';
import { StatusCode } from '../enums';

export class NotificationController {
  constructor(private notificationService: NotificationService) {}

  getMyNotifications = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const data = await this.notificationService.getForUser(user.id, user.role);
      sendResponse(res, StatusCode.OK, true, data);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, error instanceof Error ? error.message : 'Failed to fetch notifications');
    }
  };

  markAsRead = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const updated = await this.notificationService.markAsRead(req.params.id as string, user.id);
      sendResponse(res, StatusCode.OK, true, updated);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.BAD_REQUEST, false, null, error instanceof Error ? error.message : 'Failed to mark notification as read');
    }
  };

  markAllAsRead = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const result = await this.notificationService.markAllAsRead(user.id, user.role);
      sendResponse(res, StatusCode.OK, true, result);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, error instanceof Error ? error.message : 'Failed to mark all as read');
    }
  };
}
