import React, { lazy, Suspense, useState, useEffect, useMemo, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { getLocalDateInputValueAfterDays } from './utils/crmHelpers.js';
import {
  fetchCRMState,
  fetchWorkspaceSummary,
  fetchRecordsPage,
  fetchRecord,
  fetchCurrentUser,
  signIn,
  signOut,
  acceptInvitation,
  requestPasswordReset,
  resetCRMState,
  updateBranding,
  createCompany,
  updateCompany,
  deleteCompany,
  mergeCompanies,
  createContact,
  updateContact,
  deleteContact,
  mergeContacts,
  createLead,
  updateLead,
  deleteLead,
  archiveRecurringLead,
  importRecurringLeads as importRecurringLeadCompanies,
  importNonRecurringLeads as importNonRecurringLeadRows,
  clearRecurringLeads as clearRecurringLeadRecords,
  createStage,
  updateStage,
  createPipeline,
  updatePipeline,
  createDeal,
  updateDeal,
  deleteDeal,
  transitionDealStage,
  closeLostDeal,
  createRebuyDeal,
  triggerRenewalAutomation,
  createTask,
  updateTask,
  submitLeadFollowUpUpdate,
  deleteTask,
  createNote,
  createActivity,
  createUser,
  updateUser,
  updateOwnProfile,
  importContacts,
  createStageGateCheck,
  approveStageGateCheck,
  rejectStageGateCheck
} from './api/crmClient.js';
import { clearRecordsCache } from './api/recordsCache.js';
import { viewImports, prefetchView, whenIdle, warmDefaultPages } from './viewPrefetch.js';
import { PageSkeleton } from './components/skeletons/PageSkeleton.jsx';
import { Header } from './components/Header.jsx';
import { ChangePasswordDialog } from './components/ChangePasswordDialog.jsx';
import { Sidebar } from './components/Sidebar.jsx';
const LandingView = lazy(() => import('./components/LandingView.jsx').then(module => ({ default: module.LandingView })));
const LoginView = lazy(() => import('./components/LoginView.jsx').then(module => ({ default: module.LoginView })));
const AcceptInvitationView = lazy(() => import('./components/LoginView.jsx').then(module => ({ default: module.AcceptInvitationView })));
const DetailDrawer = lazy(() => import('./components/DetailDrawer.jsx').then(module => ({ default: module.DetailDrawer })));
const DashboardView = lazy(() => viewImports.dashboard().then(module => ({ default: module.DashboardView })));
const LeadsView = lazy(() => viewImports.leads().then(module => ({ default: module.LeadsView })));
const LeadJourneyView = lazy(() => viewImports.journey().then(module => ({ default: module.LeadJourneyView })));
const PipelineView = lazy(() => viewImports.pipeline().then(module => ({ default: module.PipelineView })));
const ContactsView = lazy(() => viewImports.contacts().then(module => ({ default: module.ContactsView })));
const CompaniesView = lazy(() => viewImports.companies().then(module => ({ default: module.CompaniesView })));
const TasksView = lazy(() => viewImports.tasks().then(module => ({ default: module.TasksView })));
const EmployeesView = lazy(() => viewImports.employees().then(module => ({ default: module.EmployeesView })));
const ReportsView = lazy(() => viewImports.reports().then(module => ({ default: module.ReportsView })));
const SettingsView = lazy(() => viewImports.settings().then(module => ({ default: module.SettingsView })));
const ConnectionsView = lazy(() => viewImports.connections().then(module => ({ default: module.ConnectionsView })));
const ProfileView = lazy(() => viewImports.profile().then(module => ({ default: module.ProfileView })));
const ImportExportModal = lazy(() => import('./components/ImportExportModal.jsx').then(module => ({ default: module.ImportExportModal })));
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { NotFoundView } from './components/NotFoundView.jsx';
import { ConfirmDialog } from './components/ConfirmDialog.jsx';
import { Toaster, toast } from 'sonner';
import { 
  LayoutDashboard, 
  Users, 
  CheckSquare, 
  Menu 
} from 'lucide-react';

import { normalizeStageColor, isRenewalStage } from '../backend/constants/stageConstants.js';
import { canAccessPage, getRecordUsers } from '../shared/accessPolicy.js';
import { isRecurringTask } from '../shared/leadRecurrence.js';
import { APP_PAGE_PATHS, LEAD_SECTION_PATHS, resolveAppLocation } from './utils/leadRoutes.js';
import { useUrlParamState } from './hooks/useUrlParamState.js';
const RecurringCycleDialog = lazy(() => import('./components/RecurringCycleDialog.jsx').then(module => ({ default: module.RecurringCycleDialog })));

const KNOWN_TABS = Object.keys(APP_PAGE_PATHS);
const INITIAL_COLLECTIONS = ['branding', 'users', 'stages', 'pipelines', 'leads',
  'deals', 'tasks', 'activities'];
const TAB_COLLECTIONS = {
  pipeline: ['companies', 'contacts', 'stageGateChecks'],
  contacts: ['companies', 'contacts', 'notes'],
  companies: ['companies', 'contacts'],
  settings: ['companies', 'contacts', 'notes', 'stageGateChecks'],
};

const normalizeStateStages = (data) => {
  if (!data || !data.stages) return data;
  const normalizedStages = data.stages.map(stg => ({
    ...stg,
    color: normalizeStageColor(stg.color, stg.name)
  }));
  return { ...data, stages: normalizedStages };
};

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const route = resolveAppLocation(location);
  const activeTab = route.activeTab;
  const leadSection = route.leadSection;
  const [state, setState] = useState(null);
  const [revision, setRevision] = useState(0);
  const [recurringTaskLead, setRecurringTaskLead] = useState(null);
  const [selectedPipelineId, setSelectedPipelineId] = useUrlParamState('pipeline', 'pipeline-sales');
  const [dashboardSource, setDashboardSource] = useState('all');
  const overviewCacheRef = useRef({ revision: -1, bySource: {} });

  useEffect(() => {
    const brandName = state?.branding?.appName;
    document.title = brandName && brandName !== 'Sales CRM' ? brandName : 'ClientDesk';
  }, [state?.branding?.appName]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [tabLoadError, setTabLoadError] = useState('');
  const [tabRetry, setTabRetry] = useState(0);
  const [authRequired, setAuthRequired] = useState(false);
  const [inviteToken, setInviteToken] = useState(() => new URLSearchParams(location.hash.slice(1)).get('invite'));
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Modals & Drawer
  const [isImportExportOpen, setIsImportExportOpen] = useState(false);
  const [hasOpenedImportExport, setHasOpenedImportExport] = useState(false);
  const [drawerState, setDrawerState] = useState({
    isOpen: false,
    type: 'deal',
    item: null
  });

  const handleOpenDrawer = (type, item, options = {}) => {
    if (type === 'lead' && item?.id && !options.forceDrawer) {
      navigateToLeadDetail(item);
      return;
    }
    setDrawerState({ isOpen: true, type, item });
  };

  const handleCloseDrawer = () => {
    setDrawerState(prev => ({ ...prev, isOpen: false }));
  };

  // Lead Journey Workspace State
  const [selectedLeadForJourney, setSelectedLeadForJourney] = useState(null);
  const [logoutAnchor, setLogoutAnchor] = useState(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const [leadCreateRequest, setLeadCreateRequest] = useState(0);
  const [journeyDeals, setJourneyDeals] = useState([]);

  useEffect(() => {
    if (!selectedLeadForJourney) return;
    let cancelled = false;
    Promise.all([fetchRecordsPage('deals', { leadId: selectedLeadForJourney.id, limit: 100 }),
      fetchRecord('leads', selectedLeadForJourney.id)]).then(([page, lead]) => {
      if (!cancelled) { setJourneyDeals(page.items); setSelectedLeadForJourney(lead); }
    }).catch(error => toast.error(error.message));
    return () => { cancelled = true; };
  }, [selectedLeadForJourney?.id, revision]);

  useEffect(() => {
    if (!drawerState.isOpen || !drawerState.item?.id) return;
    let cancelled = false;
    fetchRecord(drawerState.type === 'deal' ? 'deals' : 'leads', drawerState.item.id).then(item => {
      if (!cancelled) setDrawerState(previous => ({ ...previous, item }));
    }).catch(error => { if (!cancelled) toast.error(error.message); });
    return () => { cancelled = true; };
  }, [drawerState.isOpen, drawerState.item?.id, revision]);

  const currentJourneyLead = useMemo(() => {
    if (!selectedLeadForJourney) return null;
    return state?.leads?.find(l => l.id === selectedLeadForJourney.id) || selectedLeadForJourney;
  }, [selectedLeadForJourney, state?.leads]);

  const navigateToLeadSection = section => {
    const path = LEAD_SECTION_PATHS[section] || LEAD_SECTION_PATHS.new;
    const search = activeTab === 'leads' ? location.search : '';
    navigate(`${path}${search}`, { viewTransition: true });
    setSelectedLeadForJourney(null);
    setIsMobileMenuOpen(false);
    setDrawerState(previous => ({ ...previous, isOpen: false }));
  };

  const navigateToLeadDetail = (lead, section = lead?.isRecurring ? 'recurring' : leadSection) => {
    if (!lead?.id) return;
    const basePath = LEAD_SECTION_PATHS[section] || LEAD_SECTION_PATHS.new;
    const search = activeTab === 'leads' ? location.search : '';
    navigate(`${basePath}/${encodeURIComponent(lead.id)}${search}`, {
      state: { from: `${location.pathname}${location.search}` },
      viewTransition: true,
    });
    setSelectedLeadForJourney(lead);
    setIsMobileMenuOpen(false);
  };

  const handleOpenLeadFollowUp = (lead, followUpId) => {
    if (!lead?.id || !followUpId) return;
    const query = new URLSearchParams(location.search);
    query.set('followUp', followUpId);
    navigate(`${LEAD_SECTION_PATHS.recurring}/${encodeURIComponent(lead.id)}?${query}`, {
      state: { from: `${location.pathname}${location.search}` },
      viewTransition: true,
    });
    setSelectedLeadForJourney(lead);
    setIsMobileMenuOpen(false);
  };

  const handleBackFromLead = () => {
    if (location.state?.from) {
      navigate(-1);
      return;
    }
    navigate(`${LEAD_SECTION_PATHS[leadSection]}${location.search}`, { replace: true, viewTransition: true });
  };

  const navigateToTab = tab => {
    if (tab === 'leads') {
      navigateToLeadSection('new');
      return;
    }
    navigate(APP_PAGE_PATHS[tab] || APP_PAGE_PATHS.dashboard, { viewTransition: true });
  };

  const handleNavigateTab = (tab, pipelineId) => {
    if (!canAccessPage(currentUser, tab)) return;
    if (tab === 'pipeline' && pipelineId) {
      navigate(`${APP_PAGE_PATHS.pipeline}?pipeline=${encodeURIComponent(pipelineId)}`, { viewTransition: true });
      return;
    }
    navigateToTab(tab);
  };

  useEffect(() => {
    if (loading || !currentUser) return;
    if (!canAccessPage(currentUser, route.activeTab)) {
      navigate(APP_PAGE_PATHS.dashboard, { replace: true });
      return;
    }
    if (route.canonicalUrl) navigate(route.canonicalUrl, { replace: true });
  }, [currentUser, loading, navigate, route.activeTab, route.canonicalUrl]);

  useEffect(() => {
    if (!route.leadId || !currentUser) {
      if (!route.leadId) setSelectedLeadForJourney(null);
      return;
    }
    const lead = state?.leads?.find(item => item.id === route.leadId);
    if (lead) {
      setSelectedLeadForJourney(lead);
      return;
    }
    let cancelled = false;
    fetchRecord('leads', route.leadId).then(item => {
      if (!cancelled) setSelectedLeadForJourney(item);
    }).catch(error => toast.error(error.message));
    return () => { cancelled = true; };
  }, [currentUser, route.leadId, state?.leads]);

  // Global Keyboard Shortcuts (Cmd+K / Ctrl+K) focuses header search input
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.querySelector('header input')?.focus();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Load the temporary shared workspace identity from the server.
  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      try {
        const { user } = await fetchCurrentUser();
        const [data, overview] = await Promise.all([fetchCRMState(INITIAL_COLLECTIONS), fetchWorkspaceSummary()]);
        if (!cancelled) {
          setState(normalizeStateStages({ ...data, overview, auditLogs: [] }));
          setCurrentUser(user);
        }
      } catch (err) {
        if (!cancelled) {
          if (err.status === 401) setAuthRequired(true);
          else setLoadError(err.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadData();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const onSessionExpired = () => {
      if (!currentUser) return;
      clearRecordsCache();
      setCurrentUser(null);
      setAuthRequired(true);
      toast.error('Your session expired. Please sign in again.');
      navigate('/login', { replace: true, viewTransition: true });
    };
    window.addEventListener('crm:session-expired', onSessionExpired);
    return () => window.removeEventListener('crm:session-expired', onSessionExpired);
  }, [currentUser, navigate]);

  useEffect(() => {
    if (!canAccessPage(currentUser, activeTab)) return;
    const missing = (TAB_COLLECTIONS[activeTab] || []).filter(key => state && state[key] === undefined);
    if (!missing.length) return;
    let cancelled = false;
    setTabLoadError('');
    fetchCRMState(missing).then(data => {
      if (!cancelled) setState(previous => normalizeStateStages({ ...previous, ...data }));
    }).catch(error => {
      if (!cancelled) setTabLoadError(error.message || 'Could not load this view.');
    });
    return () => { cancelled = true; };
  }, [activeTab, state, tabRetry, currentUser]);

  // Warm permitted chunks and default pages without delaying the initial render.
  useEffect(() => {
    if (loading || !currentUser || !state) return;
    const controller = new AbortController();
    const cancel = whenIdle(() => {
      Object.keys(viewImports).forEach(tab => prefetchView(tab, currentUser));
      warmDefaultPages(currentUser, state, controller.signal, activeTab);
    });
    return () => { cancel(); controller.abort(); };
  }, [loading, currentUser?.id, revision, state?.stages?.[0]?.pipelineId]);

  useEffect(() => {
    if (loading || !currentUser || !state) return;
    let cancelled = false;
    const cancel = whenIdle(() => {
      const missing = [...new Set(Object.entries(TAB_COLLECTIONS)
        .filter(([tab]) => canAccessPage(currentUser, tab)).flatMap(([, keys]) => keys))]
        .filter(key => state[key] === undefined);
      if (missing.length) fetchCRMState(missing).then(data => {
        if (!cancelled) setState(previous => normalizeStateStages({ ...previous, ...data }));
      }).catch(() => {}); // Navigation retains its existing retry/error path.
    });
    return () => { cancelled = true; cancel(); };
  }, [loading, currentUser?.id]);

  // Dashboard stays constant unless an explicit mutation updates revision.

  // Memoized Pending Tasks and Renewals Count for badges (placed before any early return)
  const pendingTasksCount = state?.overview?.pendingTasksCount || 0;

  const renewalsDueCount = state?.overview?.renewalsDueCount || 0;

  const handleLogin = async (email, password) => {
    clearRecordsCache();
    const user = await signIn(email, password);
    const [data, overview] = await Promise.all([fetchCRMState(INITIAL_COLLECTIONS), fetchWorkspaceSummary()]);
    setState(normalizeStateStages({ ...data, overview, auditLogs: [] }));
    setCurrentUser(user);
    setAuthRequired(false);
    setLoadError('');
    if (['/', '/login'].includes(location.pathname)) {
      navigate('/dashboard', { replace: true, viewTransition: true });
    }
  };

  const handleLogout = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
      setLogoutAnchor(null);
      clearRecordsCache();
      setState(null);
      setCurrentUser(null);
      setAuthRequired(true);
      navigate('/', { replace: true, viewTransition: true });
    } catch (error) {
      toast.error(error.message || 'Could not sign out');
    } finally {
      setIsSigningOut(false);
    }
  };

  const handleAcceptInvitation = async password => {
    await acceptInvitation(inviteToken, password);
    await signOut().catch(() => {});
    navigate('/login', { replace: true, viewTransition: true });
    setInviteToken(null);
    setState(null);
    setCurrentUser(null);
    setAuthRequired(true);
    toast.success('Password set. Sign in to continue.');
  };

  if (inviteToken) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[var(--canvas)]" />}>
        <AcceptInvitationView onAccept={handleAcceptInvitation} />
      </Suspense>
    );
  }
  if (authRequired) {
    if (location.pathname === '/login') {
      return (
        <Suspense fallback={<div className="min-h-screen bg-[var(--canvas)]" />}>
          <LoginView onLogin={handleLogin} onRequestReset={requestPasswordReset} onBack={() => navigate('/', { viewTransition: true })} />
        </Suspense>
      );
    }
    if (location.pathname !== '/') {
      return (
        <main className="min-h-screen flex items-center justify-center bg-[var(--canvas)] p-6 text-center text-[var(--ink)]">
          <div className="max-w-md space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8">
            <div className="font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">404 · Page not found</div>
            <h1 className="font-display text-2xl font-bold tracking-[-0.02em]">We couldn&apos;t find that page.</h1>
            <p className="text-sm text-[var(--ink-muted)]">Check the URL or head back to the home page.</p>
            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/', { viewTransition: true })}
                className="inline-flex min-h-[40px] items-center rounded-full bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-white hover:bg-[var(--primary-hover)] cursor-pointer"
              >
                Back to home
              </button>
              <button
                type="button"
                onClick={() => navigate('/login', { viewTransition: true })}
                className="inline-flex min-h-[40px] items-center rounded-full border border-[var(--border)] bg-[var(--canvas)] px-5 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                Sign in
              </button>
            </div>
          </div>
        </main>
      );
    }
    return (
      <Suspense fallback={<div className="min-h-screen bg-[var(--canvas)]" />}>
        <LandingView onSignIn={() => navigate('/login', { viewTransition: true })} />
      </Suspense>
    );
  }
  if (!loading && loadError) return <main className="p-8"><p role="alert">{loadError}</p><button onClick={() => window.location.reload()}>Retry</button></main>;
  if (loading || !state || !currentUser) {
    return (
      <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] flex flex-col font-sans select-none" aria-busy="true" role="status" aria-label="Loading CRM Workspace">
        {/* Skeleton Topbar */}
        <div aria-hidden="true" className="bg-[var(--surface)] border-b border-[var(--border)] px-6 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-[var(--primary-subtle)] animate-pulse" />
            <div className="h-4 w-28 bg-[var(--border)] rounded-md animate-pulse" />
          </div>
          <div className="hidden md:block w-72 h-8 bg-[var(--surface-muted)] rounded-xl border border-[var(--border)] animate-pulse" />
          <div className="flex items-center gap-2">
            <div className="w-20 h-8 bg-[var(--surface-muted)] rounded-xl animate-pulse" />
            <div className="w-8 h-8 rounded-full bg-[var(--border)] animate-pulse" />
          </div>
        </div>

        {/* Skeleton Main Workspace */}
        <div className="flex flex-1 overflow-hidden">
          <div aria-hidden="true" className="crm-sidebar-rail p-4 space-y-3" style={{ height: 'auto' }}>
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="h-8 bg-[var(--surface-muted)] rounded-xl animate-pulse" />
            ))}
          </div>
          <div className="flex-1 min-w-0 overflow-y-auto bg-[var(--canvas)]"><PageSkeleton tab={activeTab} /></div>

        </div>
      </div>
    );
  }

  // --- HANDLERS ---

  const recordUsers = getRecordUsers(currentUser, state.users);

  const reloadState = async (...collections) => {
    const requested = collections.filter(key => key !== 'auditLogs');
    if (collections.length && !requested.length) return;
    clearRecordsCache();
    const [data, overview] = await Promise.all([fetchCRMState(requested), fetchWorkspaceSummary({ source: dashboardSource })]);
    const updated = normalizeStateStages({ ...data, overview });
    setState(prev => requested.length && prev ? { ...prev, ...updated } : updated);
    if (requested.includes('users')) {
      const { user } = await fetchCurrentUser();
      setCurrentUser(user);
    }
    setRevision(value => value + 1);
  };

  const handleDashboardSourceChange = async nextSource => {
    setDashboardSource(nextSource);
    const cache = overviewCacheRef.current;
    if (cache.revision !== revision) {
      cache.revision = revision;
      cache.bySource = {};
    }
    if (cache.bySource[nextSource]) {
      setState(prev => prev ? { ...prev, overview: cache.bySource[nextSource] } : prev);
    }
    try {
      const overview = await fetchWorkspaceSummary({ source: nextSource });
      cache.bySource[nextSource] = overview;
      setState(prev => prev ? { ...prev, overview } : prev);
    } catch (err) {
      toast.error(err.message || 'Could not filter dashboard metrics.');
    }
  };

  const handleTriggerRenewalCheck = async () => {
    try {
      const res = await triggerRenewalAutomation();
      await reloadState('deals', 'tasks', 'auditLogs');
      if (res.failures?.length) {
        toast.error(`${res.failures.length} renewal check${res.failures.length === 1 ? '' : 's'} failed: ${res.failures[0].error}`);
      } else {
        toast.success(`${res.flippedCount} renewal opportunit${res.flippedCount === 1 ? 'y' : 'ies'} created`);
      }
    } catch (err) {
      toast.error(err.message || 'Renewal check failed');
    }
  };

  const handleResetDemoData = async () => {
    await resetCRMState();
    await reloadState(...INITIAL_COLLECTIONS);
  };

  const handleUpdateBranding = async (branding) => {
    const updated = await updateBranding(branding);
    await reloadState('branding');
    return updated;
  };

  // Companies CRUD with full state reload
  const handleCreateCompany = async (comp) => {
    try {
      await createCompany(comp);
      await reloadState('companies', 'auditLogs');
      toast.success("Company created successfully");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleUpdateCompany = async (id, comp) => {
    try {
      await updateCompany(id, comp);
      await reloadState('companies');
      toast.success("Company updated");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleDeleteCompany = async (id) => {
    try {
      await deleteCompany(id);
      await reloadState('companies', 'auditLogs');
      toast.info("Company deleted");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleMergeCompanies = async (targetId, sourceId) => {
    await mergeCompanies(targetId, sourceId);
    await reloadState('companies', 'contacts', 'deals', 'tasks', 'notes', 'activities', 'auditLogs');
    toast.success('Companies merged');
  };

  // Contacts CRUD with full state reload
  const handleCreateContact = async (cnt) => {
    try {
      await createContact(cnt);
      await reloadState('contacts');
      toast.success("Contact created");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleUpdateContact = async (id, cnt) => {
    try {
      await updateContact(id, cnt);
      await reloadState('contacts');
      toast.success("Contact updated");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleDeleteContact = async (id) => {
    try {
      await deleteContact(id);
      await reloadState('contacts', 'auditLogs');
      toast.info("Contact deleted");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleMergeContacts = async (targetId, sourceId) => {
    await mergeContacts(targetId, sourceId);
    await reloadState('contacts', 'deals', 'tasks', 'notes', 'activities', 'auditLogs');
    toast.success('Contacts merged');
  };

  // Leads CRUD with targeted local state updates
  const handleCreateLead = async (lead) => {
    try {
      const created = await createLead(lead);
      await reloadState('leads', 'tasks', 'auditLogs');
      toast.success(lead.isRecurring ? 'Recurring lead created' : 'Lead created');
      return created;
    } catch (err) {
      console.error("Error creating lead", err);
      await reloadState('leads', 'tasks', 'auditLogs');
      toast.error(err.message || 'Could not create lead');
      throw err;
    }
  };

  const handleUpdateLead = async (id, lead) => {
    try {
      const updated = await updateLead(id, lead);
      setState(prev => prev ? {
        ...prev,
        leads: (prev.leads || []).map(l => l.id === id ? { ...l, ...updated } : l)
      } : prev);
      await reloadState('leads');
      toast.success(lead.isRecurring === true ? 'Recurring lead updated' : 'Lead updated');
      return updated;
    } catch (err) {
      console.error("Error updating lead", err);
      await reloadState('leads');
      toast.error(err.message || 'Could not update lead');
      throw err;
    }
  };

  const handleDeleteLead = async (id) => {
    try {
      await deleteLead(id);
      setState(prev => prev ? {
        ...prev,
        leads: (prev.leads || []).filter(l => l.id !== id)
      } : prev);
      await reloadState('leads');
      toast.info("Lead deleted");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleArchiveRecurringLead = async id => {
    try {
      await archiveRecurringLead(id);
      setState(prev => prev ? { ...prev, leads: (prev.leads || []).filter(lead => lead.id !== id) } : prev);
      await reloadState('leads', 'tasks', 'auditLogs');
      toast.success('Recurring lead archived; its history is preserved');
    } catch (error) {
      toast.error(error.message || 'Could not archive recurring lead');
      throw error;
    }
  };

  const handleImportRecurringLeadCompanies = async (rows, schedule) => {
    try {
      const result = await importRecurringLeadCompanies(rows, schedule);
      await reloadState('leads', 'auditLogs');
      const imported = result.stats.successfullyImported;
      if (imported > 0) toast.success(`Imported ${imported} recurring leads`);
      else toast.info('No new recurring leads to import');
      return result;
    } catch (err) {
      console.error('Error importing recurring leads', err);
      toast.error(err.message || 'Could not import recurring leads');
      throw err;
    }
  };

  const handleImportNonRecurringLeads = async rows => {
    try {
      const result = await importNonRecurringLeadRows(rows);
      await reloadState('leads', 'tasks', 'auditLogs');
      if (result.stats.successfullyImported > 0) {
        toast.success(`Imported ${result.stats.successfullyImported} non-recurring leads`);
      } else {
        toast.info('No new non-recurring leads to import');
      }
      if (result.stats.followUpFailures > 0) {
        toast.error(`Follow-up setup failed for ${result.stats.followUpFailures} imported lead(s)`);
      }
      return result;
    } catch (err) {
      console.error('Error importing non-recurring leads', err);
      toast.error(err.message || 'Could not import non-recurring leads');
      throw err;
    }
  };

  const handleClearRecurringLeadRecords = async () => {
    try {
      const result = await clearRecurringLeadRecords();
      await reloadState('leads', 'auditLogs');
      toast.success(`Deleted ${result.deletedCount} recurring lead${result.deletedCount === 1 ? '' : 's'}`);
      return result;
    } catch (err) {
      toast.error(err.message || 'Could not clear recurring leads');
      throw err;
    }
  };

  // Deals Basic CRUD with state reload for complete data synchronization
  const handleCreateDeal = async (deal) => {
    try {
      await createDeal(deal);
      await reloadState('deals', 'leads', 'auditLogs');
      toast.success("Opportunity created");
    } catch (err) {
      console.error("Error creating deal", err);
      await reloadState('deals', 'leads', 'auditLogs');
      toast.error(err.message || 'Could not create deal');
      throw err;
    }
  };

  const handleUpdateDeal = async (id, deal) => {
    try {
      const existing = state.deals.find(row => row.id === id) || await fetchRecord('deals', id);
      const changes = { ...deal };
      if (deal.stageId && existing && deal.stageId !== existing.stageId) {
        await transitionDealStage(id, { targetStageId: deal.stageId, note: deal.reason || '', overrideReason: deal.overrideReason, demotionReason: deal.demotionReason });
      }
      // Workflow state is written only by the server's transition service.
      for (const key of ['stageId', 'stageName', 'pendingGateCheck', 'actualCloseDate', 'lostReason', 'lostReasonNote', 'lostStageId', 'lostStageName', 'parentDealId', 'leadId', 'isRebuy', 'valueHistory']) delete changes[key];
      if (deal.stageId && existing && deal.stageId !== existing.stageId) delete changes.status;
      await updateDeal(id, changes);
      await reloadState('deals', 'leads', 'tasks', 'activities', 'auditLogs', 'stageGateChecks');
      toast.success("Deal updated");
    } catch (err) {
      console.error("Error updating deal", err);
      await reloadState('deals', 'leads', 'tasks', 'activities', 'auditLogs', 'stageGateChecks');
      toast.error(err.message || 'Could not update deal');
      throw err;
    }
  };

  const handleDeleteDeal = async (id) => {
    try {
      await deleteDeal(id);
      await reloadState('deals', 'auditLogs');
      toast.info("Deal deleted");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  // Stages CRUD
  const handleCreateStage = async (stage) => {
    await createStage(stage);
    await reloadState('stages');
  };

  const handleUpdateStage = async (id, stage) => {
    await updateStage(id, stage);
    await reloadState('stages', 'deals', 'tasks', 'stageGateChecks', 'leads');
  };

  // Tasks CRUD with full state reload
  const handleCreateTask = async (task) => {
    try {
      await createTask(task);
      await reloadState('tasks');
      toast.success("Task created");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleUpdateLeadFollowUpTask = async (taskId, payload) => {
    try {
      const result = await submitLeadFollowUpUpdate(taskId, payload);
      await reloadState('tasks', 'leads', 'deals', 'stageGateChecks', 'activities', 'auditLogs');
      toast.success(result?.approvalCheck
        ? 'Follow-up updated and stage move sent to Admin for verification.'
        : 'Follow-up updated and Admin notified.');
      return result;
    } catch (err) {
      toast.error(err.message || 'Unable to update follow-up task');
      throw err;
    }
  };

  const handleUpdateTask = async (id, task) => {
    if (isRecurringTask(id)) {
      await handleOpenRecurringTask({ id });
      return;
    }
    // Optimistically reflect task updates in UI; roll back on failure
    const previousTask = state?.tasks?.find(t => t.id === id) || null;
    if (previousTask) {
      setState(prev => prev ? {
        ...prev,
        tasks: prev.tasks.map(t => (t.id === id ? { ...t, ...task } : t)),
      } : prev);
    }
    try {
      await updateTask(id, task);
      await reloadState('tasks');
    } catch (err) {
      if (previousTask) {
        setState(prev => prev ? {
          ...prev,
          tasks: prev.tasks.map(t => (t.id === id ? previousTask : t)),
        } : prev);
      }
      if (err.status === 404) {
        try { await reloadState('tasks'); }
        catch { setRevision(value => value + 1); }
        err.userNotified = true;
      } else {
        toast.error(err.message || "Unable to save changes");
      }
      throw err;
    }
  };

  const handleOpenRecurringTask = async task => {
    try {
      const record = task.recurringFollowUpId ? task : await fetchRecord('tasks', task.id);
      const lead = await fetchRecord('leads', record.linkedId);
      if (record.recurringFollowUpId) {
        const query = new URLSearchParams(location.search);
        query.set('followUp', record.recurringFollowUpId);
        navigate(`${LEAD_SECTION_PATHS.recurring}/${encodeURIComponent(lead.id)}?${query}`, {
          state: { from: `${location.pathname}${location.search}` },
          viewTransition: true,
        });
        setSelectedLeadForJourney(lead);
        return;
      }
      setRecurringTaskLead(lead);
    } catch (err) {
      if (err.status === 404) {
        try { await reloadState('leads', 'tasks'); }
        catch { setRevision(value => value + 1); }
      } else {
        toast.error(err.message || 'Could not open the recurring lead.');
      }
    }
  };

  const handleRecurringFollowUpSaved = async () => {
    await reloadState('leads', 'tasks', 'activities', 'auditLogs');
  };

  const handleDeleteTask = async (id) => {
    try {
      await deleteTask(id);
      await reloadState('tasks');
      toast.info("Task removed");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  // Notes & Activities with full state reload
  const handleCreateNote = async (note) => {
    try {
      await createNote(note);
      await reloadState('notes');
      toast.success("Note saved");
    } catch (err) {
      toast.error(err.message || 'Could not save note');
      throw err;
    }
  };

  const handleCreateActivity = async (act) => {
    await createActivity(act);
    await reloadState('activities', 'deals', 'leads', ...(act.followUp ? ['tasks', 'auditLogs'] : []));
  };

  // Users with full state reload
  const handleCreateUser = async (u) => {
    try {
      const created = await createUser(u);
      await reloadState('users');
      toast.success("Team member added");
      return created;
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  const handleCreatePipeline = async data => {
    const created = await createPipeline(data);
    await reloadState('pipelines', 'stages');
    setSelectedPipelineId(created.id);
    toast.success('Pipeline created');
    return created;
  };

  const handleUpdatePipeline = async (id, data) => {
    const updated = await updatePipeline(id, data);
    await reloadState('pipelines');
    toast.success('Pipeline updated');
    return updated;
  };

  const handleUpdateUser = async (id, u) => {
    try {
      await updateUser(id, u);
      await reloadState('users');
      toast.success("User profile updated");
    } catch (err) {
      toast.error(err.message || "Unable to save changes");
      throw err;
    }
  };

  // CSV Import
  const handleImportContacts = async (items) => {
    await importContacts(items);
    await reloadState('contacts');
  };

  const handleOpenImportExport = async () => {
    try {
      if (!state.contacts) await reloadState('contacts');
      setHasOpenedImportExport(true);
      setIsImportExportOpen(true);
    } catch (error) { toast.error(error.message || 'Could not load records for export'); }
  };

  // Stage Gate Check Handlers
  const handleCreateStageGateCheck = async (check) => {
    try {
      await createStageGateCheck(check);
      await reloadState('deals', 'leads', 'tasks', 'stageGateChecks', 'auditLogs');
      toast.success('Approval request submitted');
    } catch (err) {
      toast.error(err.message || 'Approval request failed');
      throw err;
    }
  };

  const reportApprovalFailure = async (error, fallback) => {
    if ([404, 409].includes(error.status)) {
      try {
        await reloadState('deals', 'leads', 'tasks', 'activities', 'stageGateChecks');
      } catch {
        // Still invalidate the paginated queues if refreshing the workspace failed.
        setRevision(value => value + 1);
      }
    }
    toast.error(error.message || fallback);
    error.userNotified = true;
  };

  const handleApproveStageGateCheck = async (id, reviewer, nextFollowUpDate) => {
    try {
      await approveStageGateCheck(id, reviewer, nextFollowUpDate);
      await reloadState('deals', 'leads', 'tasks', 'activities', 'stageGateChecks', 'auditLogs');
      toast.success('Approval completed');
    } catch (err) {
      await reportApprovalFailure(err, 'Approval failed');
      throw err;
    }
  };

  const handleRejectStageGateCheck = async (id, reviewer, reason, nextFollowUpDate) => {
    try {
      await rejectStageGateCheck(id, reviewer, reason, nextFollowUpDate);
      await reloadState('deals', 'leads', 'tasks', 'activities', 'stageGateChecks', 'auditLogs');
      toast.success('Request rejected');
    } catch (err) {
      await reportApprovalFailure(err, 'Rejection failed');
      throw err;
    }
  };

  const handleSavePartialGateCheck = async (dealId, partialState) => {
    await updateDeal(dealId, { partialGateState: partialState });
    await reloadState('deals');
  };

  // Stage Transition Handlers
  const handleTransitionDealStage = async (dealId, payload) => {
    try {
      const res = await transitionDealStage(dealId, payload);
      await reloadState('deals', 'leads', 'tasks', 'activities', 'stageGateChecks', 'auditLogs');
      if (res.requiresApproval) toast.info('Stage change submitted for approval.');
      else toast.success('Deal stage updated successfully');
      return res;
    } catch (err) {
      toast.error(err.message || 'Stage transition failed');
      throw err;
    }
  };

  const handleCloseLostDeal = async (dealId, payload) => {
    try {
      const res = await closeLostDeal(dealId, payload);
      await reloadState('deals', 'leads', 'tasks', 'activities', 'stageGateChecks', 'auditLogs');
      toast.info("Deal marked as Closed Lost");
      return res;
    } catch (err) {
      toast.error(err.message || 'Close lost failed');
      throw err;
    }
  };

  const handleCreateRebuyDeal = async (parentDealId) => {
    try {
      const res = await createRebuyDeal(parentDealId, currentUser);
      await reloadState('deals', 'tasks', 'auditLogs');
      toast.success("Child rebuy opportunity generated");
      return res;
    } catch (err) {
      toast.error(err.message || 'Failed to create rebuy deal');
      throw err;
    }
  };

  const handleConvertToDeal = async (lead) => {
    try {
      const salesStages = state.stages.filter(s => s.pipelineId === 'pipeline-sales').sort((a, b) => a.order - b.order);
      const targetStage = salesStages.find(s => s.code === 'SAMPLE_SENT' || s.id === 'stg-3')
        || salesStages[2]
        || salesStages[0];
      const newDeal = {
        title: `${lead.companyName || lead.title} - Opportunity`,
        value: 35000,
        stageId: targetStage.id,
        stageName: targetStage.name,
        status: 'Active',
        companyId: lead.companyId || '',
        companyName: lead.companyName || '',
        contactId: lead.contactId || '',
        contactName: lead.contactName || '',
        ownerId: lead.ownerId || currentUser.id,
        ownerName: lead.ownerName || currentUser.name,
        leadId: lead.id,
        expectedCloseDate: getLocalDateInputValueAfterDays(30),
        isRecurring: true,
        recurrenceDays: 60
      };
      await createDeal(newDeal);
      await reloadState('deals', 'leads', 'auditLogs');
      toast.success("Lead converted to Deal successfully");
    } catch (err) {
      toast.error(err.message || 'Failed to convert lead to deal');
    }
  };

  // Quick Action Handler from Header
  const handleQuickAction = (type) => {
    if (type === 'lead') {
      navigateToLeadSection('new');
      setLeadCreateRequest(request => request + 1);
    }
    else if (type === 'deal') navigateToTab('pipeline');
    else if (type === 'contact') navigateToTab('contacts');
    else if (type === 'activity') navigateToTab('dashboard');
  };

  // Global search result selection
  const handleSelectSearchResult = (type, item) => {
    if (type === 'lead') {
      if (item) navigateToLeadDetail(item);
    } else if (type === 'deal') {
      navigate(item?.pipelineId
        ? `${APP_PAGE_PATHS.pipeline}?pipeline=${encodeURIComponent(item.pipelineId)}`
        : APP_PAGE_PATHS.pipeline, { viewTransition: true });
      if (item) setDrawerState({ isOpen: true, type: 'deal', item });
    } else if (type === 'contact') {
      navigateToTab('contacts');
    } else if (type === 'company') {
      navigateToTab('companies');
    }
  };

  return (
    <ErrorBoundary onResetState={handleResetDemoData}>
      <div className="h-full w-full bg-[var(--canvas)] text-[var(--ink)] flex flex-col font-sans antialiased selection:bg-[var(--primary)] selection:text-white overflow-hidden" style={{ viewTransitionName: 'app-screen' }}>
        
        {/* Toast Notification Container */}
        <Toaster position="top-right" richColors closeButton />

        {/* Main Body: Sidebar + Content */}
        <div className="flex-1 flex overflow-hidden">

          {/* Navigation Sidebar */}
          <Sidebar
            onPrefetch={tab => prefetchView(tab, currentUser)}
            activeTab={activeTab}
            setActiveTab={handleNavigateTab}
            navigateToLeadSection={navigateToLeadSection}
            userRole={currentUser.role}
            currentUser={currentUser}
            branding={state.branding}
            onLogout={rect => setLogoutAnchor(rect && typeof rect.top === 'number' ? rect : { top: window.innerHeight - 56, bottom: window.innerHeight - 16, left: 16, right: 64, width: 48, height: 40 })}
            pendingTasksCount={pendingTasksCount}
            renewalsDueCount={renewalsDueCount}
            onOpenImportExport={handleOpenImportExport}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
          />

          <div className="flex min-w-0 flex-1 flex-col">
          <Header activeTab={activeTab} leadSection={leadSection} currentUser={currentUser}
            onLogout={rect => setLogoutAnchor(rect && typeof rect.top === 'number' ? rect : { top: window.innerHeight - 56, bottom: window.innerHeight - 16, left: 16, right: 64, width: 48, height: 40 })}
            onNavigateNotification={href => navigate(href, { viewTransition: true })}
            onSelectSearchResult={handleSelectSearchResult}
            onOpenQuickAction={handleQuickAction}
            isMobileMenuOpen={isMobileMenuOpen}
            onToggleMobileMenu={() => setIsMobileMenuOpen(prev => !prev)} />
          {/* Dynamic Tab Content View */}
          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto bg-[var(--canvas)] overscroll-contain pb-16 md:pb-0" style={{ viewTransitionName: 'app-main' }}>
            <Suspense fallback={<PageSkeleton tab={activeTab} journey={Boolean(selectedLeadForJourney)} stages={state.stages?.filter(stage => stage.pipelineId === selectedPipelineId)} />}>
            {(TAB_COLLECTIONS[activeTab] || []).some(key => state[key] === undefined)
              ? tabLoadError ? <div className="p-8 text-sm text-[var(--ink-muted)]" role="alert">{tabLoadError}<button className="ml-3 underline" onClick={() => setTabRetry(value => value + 1)}>Retry</button></div>
                : <PageSkeleton tab={activeTab} stages={state.stages?.filter(stage => stage.pipelineId === selectedPipelineId)} />
              : <div key={currentJourneyLead ? `journey:${currentJourneyLead.id}` : activeTab} className="crm-view-enter h-full">
            {activeTab === 'dashboard' && (
              <DashboardView revision={revision} onOpenRecurringTask={handleOpenRecurringTask}
                state={state}
                currentUser={currentUser}
                dashboardSource={dashboardSource}
                onChangeDashboardSource={handleDashboardSourceChange}
                onNavigateTab={handleNavigateTab}
                onNavigateHref={href => navigate(href, { viewTransition: true })}
                onTriggerRenewalCheck={handleTriggerRenewalCheck}
                onOpenLeadModal={() => handleQuickAction('lead')}
                onOpenDrawer={handleOpenDrawer}
                onUpdateTask={handleUpdateTask}
                onApproveStageGateCheck={handleApproveStageGateCheck}
                onRejectStageGateCheck={handleRejectStageGateCheck}
              />
            )}

            {activeTab === 'leads' && (
              currentJourneyLead ? (
                <LeadJourneyView
                  lead={currentJourneyLead}
                  stages={state.stages}
                  deals={journeyDeals}
                  users={recordUsers}
                  currentUser={currentUser}
                  branding={state.branding}
                  onBack={handleBackFromLead}
                  onOpenDrawer={(type, item) => handleOpenDrawer(type, item, { forceDrawer: true })}
                  onUpdateLead={handleUpdateLead}
                  onUpdateDeal={handleUpdateDeal}
                  onCreateActivity={handleCreateActivity}
                  onCreateTask={handleCreateTask}
                  onUpdateTask={handleUpdateTask}
                  onTransitionDealStage={handleTransitionDealStage}
                  onRecurringFollowUpSaved={handleRecurringFollowUpSaved}
                />
              ) : (
                <LeadsView revision={revision}
                  leadSection={leadSection}
                  onLeadSectionChange={navigateToLeadSection}
                  createRequest={leadCreateRequest}
                  onConsumeCreateRequest={() => setLeadCreateRequest(0)}
                  leads={state.leads}
                  stages={state.stages}
                  deals={state.deals}
                  users={recordUsers}
                  currentUser={currentUser}
                  branding={state.branding}
                  onCreateLead={handleCreateLead}
                  onImportNonRecurringLeads={handleImportNonRecurringLeads}
                  onImportRecurringLeads={handleImportRecurringLeadCompanies}
                  onRecurringChanged={() => reloadState('leads', 'tasks', 'activities', 'auditLogs')}
                  onClearRecurringLeads={handleClearRecurringLeadRecords}
                  onUpdateLead={handleUpdateLead}
                  onDeleteLead={handleDeleteLead}
                  onArchiveRecurringLead={handleArchiveRecurringLead}
                  onConvertToDeal={handleConvertToDeal}
                  onCreateActivity={handleCreateActivity}
                  onCreateNote={handleCreateNote}
                  onTransitionDealStage={handleTransitionDealStage}
                  onCreateTask={handleCreateTask}
                  onSubmitStageGateCheck={handleCreateStageGateCheck}
                  onApproveStageGateCheck={handleApproveStageGateCheck}
                  onRejectStageGateCheck={handleRejectStageGateCheck}
                  onOpenDrawer={handleOpenDrawer}
                  onOpenLeadJourney={navigateToLeadDetail}
                  onOpenRecurringFollowUp={handleOpenLeadFollowUp}
                />
              )
            )}

            {activeTab === 'pipeline' && (
              <div>
              <div className="px-4 pt-4 sm:px-6 md:px-8 flex items-center gap-3 bg-[var(--canvas)]">
                <label htmlFor="active-pipeline" className="text-xs font-bold text-[var(--ink-muted)]">Pipeline</label>
                <select id="active-pipeline" value={selectedPipelineId} onChange={event => setSelectedPipelineId(event.target.value)}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]">
                  {(state.pipelines || []).filter(pipeline => pipeline.active || pipeline.id === selectedPipelineId).map(pipeline =>
                    <option key={pipeline.id} value={pipeline.id}>{pipeline.name}</option>)}
                </select>
              </div>
              <PipelineView revision={revision} allStages={state.stages}
                deals={state.deals.filter(deal => deal.pipelineId === selectedPipelineId)}
                stages={state.stages.filter(stage => stage.pipelineId === selectedPipelineId)}
                users={recordUsers}
                companies={state.companies}
                contacts={state.contacts}
                currentUser={currentUser}
                branding={state.branding}
                onCreateDeal={deal => handleCreateDeal({ ...deal, pipelineId: selectedPipelineId })}
                onUpdateDeal={handleUpdateDeal}
                onDeleteDeal={handleDeleteDeal}
                onCreateActivity={handleCreateActivity}
                onCreateTask={handleCreateTask}
                onSubmitStageGateCheck={handleCreateStageGateCheck}
                onApproveStageGateCheck={handleApproveStageGateCheck}
                onRejectStageGateCheck={handleRejectStageGateCheck}
                onSavePartialGateCheck={handleSavePartialGateCheck}
                onOpenSettings={() => handleNavigateTab('settings')}
                onTransitionDealStage={handleTransitionDealStage}
                onCloseLostDeal={handleCloseLostDeal}
                onCreateRebuyDeal={handleCreateRebuyDeal}
                onOpenDrawer={handleOpenDrawer}
              />
              </div>
            )}

            {activeTab === 'contacts' && (
              <ContactsView revision={revision}
                branding={state.branding}
                contacts={state.contacts}
                companies={state.companies}
                users={recordUsers}
                stages={state.stages}
                deals={state.deals}
                notes={state.notes}
                activities={state.activities}
                currentUser={currentUser}
                onCreateContact={handleCreateContact}
                onUpdateContact={handleUpdateContact}
                onDeleteContact={handleDeleteContact}
                onMergeContacts={handleMergeContacts}
                onCreateNote={handleCreateNote}
                onCreateActivity={handleCreateActivity}
                onCreateTask={handleCreateTask}
                onTransitionDealStage={handleTransitionDealStage}
              />
            )}

            {activeTab === 'companies' && (
              <CompaniesView revision={revision}
                branding={state.branding}
                companies={state.companies}
                contacts={state.contacts}
                deals={state.deals}
                currentUser={currentUser}
                onCreateCompany={handleCreateCompany}
                onUpdateCompany={handleUpdateCompany}
                onDeleteCompany={handleDeleteCompany}
                onMergeCompanies={handleMergeCompanies}
                onCreateActivity={handleCreateActivity}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksView revision={revision} onOpenRecurringTask={handleOpenRecurringTask}
                tasks={state.tasks}
                users={recordUsers}
                leads={state.leads}
                deals={state.deals}
                stages={state.stages}
                currentUser={currentUser}
                onCreateTask={handleCreateTask}
                onUpdateTask={handleUpdateTask}
                onUpdateLeadFollowUpTask={handleUpdateLeadFollowUpTask}
                onDeleteTask={handleDeleteTask}
                onApproveStageGateCheck={handleApproveStageGateCheck}
                onRejectStageGateCheck={handleRejectStageGateCheck}
              />
            )}

            {activeTab === 'employees' && canAccessPage(currentUser, 'employees') && (
              <EmployeesView
                ownerStats={state.overview?.ownerStats || []}
                users={state.users}
                leads={state.leads}
                deals={state.deals}
                currentUser={currentUser}
                onCreateUser={handleCreateUser}
                onUpdateUser={handleUpdateUser}
              />
            )}

            {activeTab === 'reports' && (
              <ReportsView
                state={state}
                currentUser={currentUser}
                onCreateDeal={handleCreateDeal}
              />
            )}

            {activeTab === 'connections' && <ConnectionsView />}

            {activeTab === 'profile' && (
              <ProfileView
                currentUser={currentUser}
                state={state}
                pendingTasksCount={pendingTasksCount}
                renewalsDueCount={renewalsDueCount}
                onSaveProfile={async (payload) => {
                  const res = await updateOwnProfile(payload);
                  if (res?.user) {
                    setCurrentUser(res.user);
                    setState(prev => prev ? ({
                      ...prev,
                      users: (prev.users || []).map(u => u.id === res.user.id ? { ...u, ...res.user } : u),
                    }) : prev);
                  }
                  return res;
                }}
                onOpenChangePassword={() => setIsChangePasswordOpen(true)}
                onNavigateTab={handleNavigateTab}
                onLogout={rect => setLogoutAnchor(rect && typeof rect.top === 'number' ? rect : { top: window.innerHeight - 56, bottom: window.innerHeight - 16, left: 16, right: 64, width: 48, height: 40 })}
              />
            )}

            {activeTab === 'settings' && canAccessPage(currentUser, 'settings') && (
              <SettingsView
                branding={state.branding}
                stages={state.stages}
                pipelines={state.pipelines || []}
                users={state.users}
                records={state}
                onHistoricalLinkResolved={() => reloadState('deals', 'tasks', 'activities', 'auditLogs')}
                onUpdateBranding={handleUpdateBranding}
                onMessagingSettingsChanged={() => reloadState('branding')}
                onCreateStage={handleCreateStage}
                onUpdateStage={handleUpdateStage}
                onCreatePipeline={handleCreatePipeline}
                onUpdatePipeline={handleUpdatePipeline}
                onResetDemoData={handleResetDemoData}
              />
            )}

            {/* Custom 404 View for unrecognized module tabs */}
            {!KNOWN_TABS.includes(activeTab) && (
              <NotFoundView
                requestedTab={activeTab}
                onNavigateTab={handleNavigateTab}
                onOpenSearch={() => document.querySelector('header input')?.focus()}
              />
            )}
            </div>}
            </Suspense>
          </main>
          </div>

        </div>

        {/* 360° Slide-Over Detail Drawer */}
        {drawerState.isOpen && (
          <Suspense fallback={null}>
            <DetailDrawer
          isOpen={drawerState.isOpen}
          onClose={handleCloseDrawer}
          deal={drawerState.type === 'deal' ? (state.deals.find(d => d.id === drawerState.item?.id) || drawerState.item) : null}
          lead={drawerState.type === 'lead' ? (state.leads.find(l => l.id === drawerState.item?.id) || drawerState.item) : null}
          type={drawerState.type}
          stages={state.stages}
          users={recordUsers}
          companies={state.companies}
          contacts={state.contacts}
          tasks={state.tasks}
          activities={state.activities}
          currentUser={currentUser}
          onUpdateDeal={handleUpdateDeal}
          onUpdateLead={handleUpdateLead}
          onCreateActivity={handleCreateActivity}
          onCreateNote={handleCreateNote}
          onCreateTask={handleCreateTask}
          onUpdateTask={handleUpdateTask}
          onOpenStageGateModal={() => {
            navigateToTab('pipeline');
            handleCloseDrawer();
          }}
          onCloseLostDeal={handleCloseLostDeal}
          onCreateRebuyDeal={handleCreateRebuyDeal}
        />
          </Suspense>
        )}

        {/* Sign-out Confirmation Popover */}
        <ConfirmDialog
          isOpen={Boolean(logoutAnchor)}
          anchorRect={logoutAnchor}
          title="Sign out?"
          description="You will need to sign in again to access your workspace."
          confirmLabel="Sign out"
          cancelLabel="Cancel"
          isSubmitting={isSigningOut}
          onConfirm={handleLogout}
          onCancel={() => setLogoutAnchor(null)}
        />

        {/* Global Modals */}
        {recurringTaskLead && <Suspense fallback={<PageSkeleton tab="leads" journey />}>
          <RecurringCycleDialog lead={recurringTaskLead} currentUser={currentUser} onClose={() => setRecurringTaskLead(null)}
            onChanged={async () => { await reloadState('leads', 'tasks', 'activities'); toast.success('Cycle update recorded'); }} />
        </Suspense>}
        {hasOpenedImportExport && <Suspense fallback={null}>
          <ImportExportModal
            isOpen={isImportExportOpen}
            onClose={() => setIsImportExportOpen(false)}
            state={state}
          />
        </Suspense>}
        <ChangePasswordDialog
          isOpen={isChangePasswordOpen}
          onClose={() => setIsChangePasswordOpen(false)}
        />

        {/* Mobile Bottom Navigation Bar (< md) */}
        <nav 
          aria-label="Mobile Navigation Bar"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--surface)] border-t border-[var(--border)] px-2 py-1.5 flex items-center justify-around shadow-[0_-2px_10px_rgba(18,22,28,0.06)]"
        >
          {[
            { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'leads', label: 'Leads', icon: Users },
            { id: 'tasks', label: 'Tasks', icon: CheckSquare, badge: pendingTasksCount > 0 },
            { id: 'menu', label: 'More', icon: Menu, isAction: true }
          ].map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onMouseEnter={() => prefetchView(item.id, currentUser)}
                onFocus={() => prefetchView(item.id, currentUser)}
                onTouchStart={() => prefetchView(item.id, currentUser)}
                onClick={() => {
                  if (item.isAction) {
                    setIsMobileMenuOpen(prev => !prev);
                  } else {
                    handleNavigateTab(item.id);
                  }
                }}
                aria-label={item.label}
                aria-current={isActive && !item.isAction ? 'page' : undefined}
                className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-[transform,opacity] relative cursor-pointer ${
                  isActive && !item.isAction
                    ? 'text-[var(--primary)] font-bold'
                    : 'text-[var(--ink-muted)] hover:text-[var(--ink)] font-medium'
                }`}
              >
                <div className="relative">
                  <Icon className={`w-5 h-5 ${isActive && !item.isAction ? 'text-[var(--primary)]' : 'text-[var(--ink-muted)]'}`} />
                  {item.badge && (
                    <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-[var(--warning)]" />
                  )}
                </div>
                <span className="text-[10px] mt-0.5 leading-tight">{item.label}</span>
              </button>
            );
          })}
        </nav>

      </div>
    </ErrorBoundary>
  );
}
