import { prisma } from '../prisma.js';
import { createApprovalRequest, decideApproval } from './approvalExecutionService.js';

export const getStageGateChecks = async () => prisma.stageGateCheck.findMany({
  orderBy: { timestamp: 'desc' }
});

export const createStageGateCheck = createApprovalRequest;

export const approveStageGateCheck = (id, reviewer, nextFollowUpDate) =>
  decideApproval(id, reviewer, 'approved', undefined, nextFollowUpDate);

export const rejectStageGateCheck = (id, reviewer, reason, nextFollowUpDate) =>
  decideApproval(id, reviewer, 'rejected', reason, nextFollowUpDate);
