import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({
  fetchRecordsPage: vi.fn(),
  fetchReportSummary: vi.fn(),
  fetchReportAuditPage: vi.fn(),
  fetchIntegrationStatus: vi.fn(),
}));

vi.mock('../frontend/api/crmClient.js', () => api);
vi.mock('../shared/accessPolicy.js', () => ({ canAccessPage: vi.fn(() => true) }));

import { warmDefaultPages } from '../frontend/viewPrefetch.js';

describe('warmDefaultPages', () => {
  let activeRequests;
  let peakRequests;

  beforeEach(() => {
    activeRequests = 0;
    peakRequests = 0;
    const request = () => new Promise(resolve => {
      activeRequests += 1;
      peakRequests = Math.max(peakRequests, activeRequests);
      setTimeout(() => {
        activeRequests -= 1;
        resolve({});
      }, 5);
    });
    Object.values(api).forEach(mock => mock.mockImplementation(request));
  });

  it('limits background page warming to three concurrent API requests', async () => {
    const results = await warmDefaultPages({ id: 'admin', role: 'Admin' }, { stages: [] });

    expect(peakRequests).toBe(3);
    expect(results).toHaveLength(12);
    expect(results.every(result => result.status === 'fulfilled')).toBe(true);
  });

  it('does not background-prefetch the active page', async () => {
    await warmDefaultPages({ id: 'admin', role: 'Admin' }, { stages: [] }, undefined, 'contacts');

    expect(api.fetchRecordsPage.mock.calls.some(([resource]) => resource === 'contacts')).toBe(false);
  });
});
