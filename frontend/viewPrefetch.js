import { canAccessPage } from '../shared/accessPolicy.js';
import { fetchRecordsPage, fetchReportSummary, fetchReportAuditPage, fetchIntegrationStatus } from './api/crmClient.js';

const WARM_REQUEST_CONCURRENCY = 3;

export const viewImports = {
  dashboard: () => import('./components/DashboardView.jsx'),
  leads: () => import('./components/LeadsView.jsx'),
  journey: () => import('./components/LeadJourneyView.jsx'),
  pipeline: () => import('./components/PipelineView.jsx'),
  contacts: () => import('./components/ContactsView.jsx'),
  companies: () => import('./components/CompaniesView.jsx'),
  tasks: () => import('./components/TasksView.jsx'),
  employees: () => import('./components/EmployeesView.jsx'),
  reports: () => import('./components/ReportsView.jsx'),
  settings: () => import('./components/SettingsView.jsx'),
  connections: () => import('./components/ConnectionsView.jsx'),
  profile: () => import('./components/ProfileView.jsx'),
};

export function prefetchView(tab, user) {
  if (canAccessPage(user, tab === 'journey' ? 'leads' : tab)) viewImports[tab]?.().catch(() => {});
}

export function whenIdle(callback) {
  if (globalThis.requestIdleCallback) {
    const id = globalThis.requestIdleCallback(callback, { timeout: 1500 });
    return () => globalThis.cancelIdleCallback(id);
  }
  const id = setTimeout(callback, 100);
  return () => clearTimeout(id);
}

export function warmDefaultPages(user, state, signal, activeTab) {
  const pageJobs = [
    ['leads', 'leads', { q: '', source: 'All', owner: 'All', stage: 'All', quick: 'All', recurring: 'false' }],
    ['leads', 'leads', { q: '', owner: 'All', status: 'All', recurrenceDate: 'All', recurring: 'true', sort: 'recurrence-asc', recurrenceView: 'All' }],
    ['pipeline', 'deals', { pipeline: state.stages?.find(stage => stage.pipelineId === 'pipeline-sales')?.pipelineId || state.stages?.[0]?.pipelineId, q: '', status: 'All', quick: 'All' }],
    ['contacts', 'contacts', { q: '' }],
    ['companies', 'companies', { q: '' }],
    ['tasks', 'tasks', { q: '', owner: user.id, queue: 'followups', type: 'All', showCompleted: 'false' }],
    ['dashboard', 'dashboard-queue', { type: 'all', limit: 4 }],
    ['dashboard', 'tasks', { owner: user.id, queue: 'followups', showCompleted: 'false', limit: 4 }],
    ['dashboard', 'activities', { sort: 'recent', limit: 4 }],
  ];
  const requests = [];
  if (activeTab !== 'reports' && canAccessPage(user, 'reports')) {
    const rep = user.role === 'Sales Rep' ? user.id : 'All';
    const month = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 7);
    requests.push(() => fetchReportSummary(rep, month), () => fetchReportAuditPage(rep, 'All'));
  }
  if (activeTab !== 'connections' && canAccessPage(user, 'connections')) requests.push(() => fetchIntegrationStatus());
  requests.push(...pageJobs.filter(([tab]) => tab !== activeTab && canAccessPage(user, tab))
    .map(([, resource, filters]) => () => fetchRecordsPage(resource, filters, signal)));

  let nextRequest = 0;
  const results = new Array(requests.length);
  const workers = Array.from({ length: Math.min(WARM_REQUEST_CONCURRENCY, requests.length) }, async () => {
    while (nextRequest < requests.length) {
      const index = nextRequest++;
      [results[index]] = await Promise.allSettled([Promise.resolve().then(requests[index])]);
    }
  });
  return Promise.all(workers).then(() => results);
}
