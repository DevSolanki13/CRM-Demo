import { describe, it, expect } from 'vitest';
import { addCalendarDays, nextRenewalDate } from '../backend/services/renewalService.js';
import { getNextLeadRecurrenceDate } from '../shared/leadRecurrence.js';
import { allowedStageTargets, isBackwardStageMove, isLostStage } from '../backend/constants/stageConstants.js';
import { escapeCSVCell } from '../frontend/utils/crmHelpers.js';

describe('QA regression checks', () => {
  it('accepts Unicode letters with numbers and rejects numbers-only titles', () => {
    const isRejected = (value) => /^\d+$/.test(value) || !/\p{L}/u.test(value);
    expect(isRejected('12345')).toBe(true);
    expect(isRejected('🚀🔥')).toBe(true);
    expect(isRejected('Lead 101')).toBe(false);
    expect(isRejected('राम ट्रेडर्स 101')).toBe(false);
    expect(isRejected('田中商事')).toBe(false);
    expect(isRejected('Acme 🚀 Deal')).toBe(false);
  });

  it('distinguishes normal forward, backward, skip, and Closed Lost stage moves', () => {
    const stages = [
      { id: 'stg-1', pipelineId: 'pipeline-sales', code: 'NEW_LEAD', name: 'New Lead', order: 1, category: 'New' },
      { id: 'stg-2', pipelineId: 'pipeline-sales', code: 'CONTACTED', name: 'Contacted', order: 2, category: 'Pipeline' },
      { id: 'stg-3', pipelineId: 'pipeline-sales', code: 'SAMPLE_SENT', name: 'Sample Sent', order: 3, category: 'Pipeline' },
      { id: 'stg-4', pipelineId: 'pipeline-sales', code: 'PROPOSAL_SENT', name: 'Proposal Sent', order: 4, category: 'Pipeline' },
      { id: 'stg-8', pipelineId: 'pipeline-sales', code: 'CLOSED_LOST', name: 'Closed Lost', order: 8, category: 'Lost' },
    ];
    const [newLead, contacted, , proposal, lost] = stages;

    expect(allowedStageTargets(newLead, stages).some(s => s.id === contacted.id)).toBe(true);
    expect(allowedStageTargets(newLead, stages).some(s => s.id === proposal.id)).toBe(false);
    expect(isBackwardStageMove(contacted, newLead)).toBe(true);
    expect(isBackwardStageMove(newLead, contacted)).toBe(false);
    expect(isLostStage(lost)).toBe(true);
  });

  it('computes Buy Again and recurring dates accurately across month-end and leap years', () => {
    expect(addCalendarDays('2026-01-31', 30)).toBe('2026-03-02');
    expect(addCalendarDays('2026-02-30', 30)).toBeNull();
    expect(nextRenewalDate([{ actualCloseDate: '2026-10-01' }, { actualCloseDate: '2026-11-15' }], 60)).toBe('2027-01-14');
    expect(getNextLeadRecurrenceDate('2026-01-31', 'monthly', 1, '2026-01-31')).toBe('2026-02-28');
    expect(getNextLeadRecurrenceDate('2028-01-31', 'monthly', 1, '2028-01-31')).toBe('2028-02-29');
    expect(getNextLeadRecurrenceDate('2026-12-01', 'monthly_dates', 1, '2026-12-10', [5, 20])).toBe('2026-12-20');
  });

  it('escapes CSV formula injection prefixes including tab/CR without corrupting normal text', () => {
    expect(escapeCSVCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCSVCell('\t=cmd|calc')).toBe("'\t=cmd|calc");
    expect(escapeCSVCell('\r=1+1')).toBe('"\'\r=1+1"');
    expect(escapeCSVCell('+123')).toBe("'+123");
    expect(escapeCSVCell('@foo')).toBe("'@foo");
    expect(escapeCSVCell('-100')).toBe("'-100");
    expect(escapeCSVCell('tom')).toBe('tom');
    expect(escapeCSVCell('ravi')).toBe('ravi');
    expect(escapeCSVCell('test')).toBe('test');
  });
});
