import { Request, Response } from 'express';
import { z } from 'zod';
import { SupportService } from '../services/SupportService';
import { sendResponse } from '../utils/responseHandler';
import { StatusCode } from '../enums';
import {
  createTicketSchema,
  updateTicketStatusSchema,
  addTicketMessageSchema,
} from '../validations/support.validation';

export class SupportController {
  constructor(private supportService: SupportService) {}

  create = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const dto = createTicketSchema.parse(req.body);
      const ticket = await this.supportService.createTicket(user.id, user.role, dto);
      sendResponse(res, StatusCode.CREATED, true, ticket);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        sendResponse(res, StatusCode.BAD_REQUEST, false, null, error.issues.map(e => e.message).join(', '));
      } else {
        sendResponse(res, StatusCode.BAD_REQUEST, false, null, error instanceof Error ? error.message : 'Failed to create ticket');
      }
    }
  };

  getMyTickets = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const tickets = await this.supportService.getMyTickets(user.id, {
        status: req.query.status as string | undefined,
        search: req.query.search as string | undefined,
      });
      sendResponse(res, StatusCode.OK, true, tickets);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, error instanceof Error ? error.message : 'Failed to load tickets');
    }
  };

  getRezulterInbox = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const tickets = await this.supportService.getRezulterInbox(user.id, {
        status: req.query.status as string | undefined,
        search: req.query.search as string | undefined,
      });
      sendResponse(res, StatusCode.OK, true, tickets);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, error instanceof Error ? error.message : 'Failed to load inbox');
    }
  };

  getAllTickets = async (req: Request, res: Response) => {
    try {
      const tickets = await this.supportService.getAllTickets({
        reporterRole: req.query.reporterRole as string | undefined,
        status: req.query.status as string | undefined,
        search: req.query.search as string | undefined,
      });
      sendResponse(res, StatusCode.OK, true, tickets);
    } catch (error: unknown) {
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, error instanceof Error ? error.message : 'Failed to load all tickets');
    }
  };

  updateStatus = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const { status } = updateTicketStatusSchema.parse(req.body);
      const updated = await this.supportService.updateTicketStatus(req.params.id as string, user.id, user.role, status);
      sendResponse(res, StatusCode.OK, true, updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        sendResponse(res, StatusCode.BAD_REQUEST, false, null, error.issues.map(e => e.message).join(', '));
      } else {
        sendResponse(res, StatusCode.BAD_REQUEST, false, null, error instanceof Error ? error.message : 'Failed to update status');
      }
    }
  };

  addMessage = async (req: Request, res: Response) => {
    try {
      const user = (req as any).user;
      const { text } = addTicketMessageSchema.parse(req.body);
      const updated = await this.supportService.addMessage(req.params.id as string, user.id, user.role, text);
      sendResponse(res, StatusCode.OK, true, updated);
    } catch (error: unknown) {
      if (error instanceof z.ZodError) {
        sendResponse(res, StatusCode.BAD_REQUEST, false, null, error.issues.map(e => e.message).join(', '));
      } else {
        sendResponse(res, StatusCode.BAD_REQUEST, false, null, error instanceof Error ? error.message : 'Failed to send message');
      }
    }
  };
}
