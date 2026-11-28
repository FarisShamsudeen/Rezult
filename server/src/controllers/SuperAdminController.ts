import { Request, Response } from 'express';
import { SuperAdminService } from '../services/SuperAdminService';
import { sendResponse } from '../utils/responseHandler';
import { StatusCode } from '../enums';

export class SuperAdminController {
  private superAdminService: SuperAdminService;

  constructor(superAdminService: SuperAdminService) {
    this.superAdminService = superAdminService;
  }

  getDashboardStats = async (req: Request, res: Response): Promise<void> => {
    try {
      const stats = await this.superAdminService.getDashboardStats();
      sendResponse(res, StatusCode.OK, true, stats);
    } catch (error: any) {
      console.error('Error fetching dashboard stats:', error);
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, 'Failed to fetch dashboard stats');
    }
  };

  getAllAssessments = async (req: Request, res: Response): Promise<void> => {
    try {
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = parseInt(req.query.limit as string, 10) || 10;
      const search = (req.query.search as string) || '';
      const status = (req.query.status as string) || undefined;

      const result = await this.superAdminService.getAllAssessments({ page, limit, search, status });
      sendResponse(res, StatusCode.OK, true, result);
    } catch (error: any) {
      console.error('Error fetching super admin assessments:', error);
      sendResponse(res, StatusCode.INTERNAL_SERVER_ERROR, false, null, 'Failed to fetch assessments');
    }
  };

  deleteAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      await this.superAdminService.deleteAssessment(id);
      sendResponse(res, StatusCode.OK, true, null, 'Assessment deleted successfully');
    } catch (error: any) {
      const status = error.message === 'Assessment not found' ? StatusCode.NOT_FOUND : StatusCode.INTERNAL_SERVER_ERROR;
      sendResponse(res, status, false, null, error.message || 'Failed to delete assessment');
    }
  };
}
