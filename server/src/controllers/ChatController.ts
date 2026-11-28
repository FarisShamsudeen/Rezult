import { Request, Response } from 'express';
import { ChatService } from '../services/ChatService';
import { sendResponse } from '../utils/responseHandler';
import { StatusCode } from '../enums';

export class ChatController {
  constructor(private chatService: ChatService) {}

  getContacts = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const contacts = await this.chatService.getContacts(user.id, user.role);
      sendResponse(res, StatusCode.OK, true, contacts);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, error instanceof Error ? error.message : 'Failed to load contacts');
    }
  };

  getMessages = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const messages = await this.chatService.getMessages(user.id, req.params.peerId as string);
      sendResponse(res, StatusCode.OK, true, messages);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.BAD_REQUEST, false, null, error instanceof Error ? error.message : 'Failed to load messages');
    }
  };

  sendMessage = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const msg = await this.chatService.sendMessage(
        user.id,
        user.role,
        req.params.peerId as string,
        req.body?.message || ''
      );
      sendResponse(res, StatusCode.CREATED, true, msg);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.BAD_REQUEST, false, null, error instanceof Error ? error.message : 'Failed to send message');
    }
  };
}
