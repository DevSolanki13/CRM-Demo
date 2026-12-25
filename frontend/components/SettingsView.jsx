import { getCachedRecordsPage } from '../api/recordsCache.js';
import { SettingsRulesSkeleton } from './skeletons/SettingsSkeleton.jsx';
import React, { useState, useEffect, useRef } from 'react';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import { 
  Settings, 
  Palette, 
  Kanban, 
  Save, 
  RotateCcw, 
  Check,
  Sparkles,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Play,
  ToggleLeft,
  ToggleRight,
  RefreshCw,
  Mail,
  MessageCircle
} from 'lucide-react';
import { fetchAutomationRules, fetchAutomationStatus, updateAutomationRules, fetchMessagingSettings, updateMessagingSettings } from '../api/crmClient.js';
import { toast } from 'sonner';
import { defaultStageProbability } from '../utils/reportMetrics.js';
import { DEFAULT_APPROVAL_POLICY } from '../../backend/services/approvalPolicy.js';
import { ReferenceRepairView } from './ReferenceRepairView.jsx';
import { useUrlParamState } from '../hooks/useUrlParamState.js';

export const SettingsView = ({
  branding,
  stages,
  pipelines = [],
  users = [],
  records,
  onHistoricalLinkResolved,
  onUpdateBranding,
  onMessagingSettingsChanged,
  onCreateStage,
  onUpdateStage,
  onCreatePipeline,
  onUpdatePipeline,
  onResetDemoData
}) => {
  const [brandingForm, setBrandingForm] = useState({ ...branding });
  const [activeTab, setActiveTab] = useUrlParamState('section', 'branding');
  const [tabDir, setTabDir] = useState(1);
  const settingsTabsRef = useRef(null);
  const settingsTabBox = useSlidingIndicator(settingsTabsRef, activeTab);
  const selectTab = (next) => {
    const order = ['branding', 'stages', 'automation', 'messaging', 'approvals', 'forecast', 'links', 'reset'];
    const prevIdx = order.indexOf(activeTab);
    const nextIdx = order.indexOf(next);
    if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
      setTabDir(nextIdx > prevIdx ? 1 : -1);
    }
    setActiveTab(next);
  };
  
  const [newStageName, setNewStageName] = useState('');
  const [newStageColor, setNewStageColor] = useState('#FFFFFF');
  const [newPipelineName, setNewPipelineName] = useState('');
  const [settingsPipelineId, setSettingsPipelineId] = useUrlParamState('settingsPipeline', 'pipeline-sales');
  const settingsPipeline = pipelines.find(pipeline => pipeline.id === settingsPipelineId);
  const pipelineStages = stages.filter(stage => stage.pipelineId === settingsPipelineId);

  const [savedSuccess, setSavedSuccess] = useState(false);

  // Automation Rules State
  const [rules, setRules] = useState(() => getCachedRecordsPage('automation-rules', {}) || []);
  const [loadingRules, setLoadingRules] = useState(false);
  const [savingRules, setSavingRules] = useState(false);
  const [automationStatus, setAutomationStatus] = useState(null);
  const [messagingSettings, setMessagingSettings] = useState(() => ({
    whatsappEnabled: branding?.customFields?.messaging?.whatsappEnabled !== false,
    emailEnabled: branding?.customFields?.messaging?.emailEnabled !== false,
  }));
  const [loadingMessaging, setLoadingMessaging] = useState(false);
  const [savingMessaging, setSavingMessaging] = useState(false);
  const [messagingError, setMessagingError] = useState('');
  const [forecastMonth, setForecastMonth] = useUrlParamState('month', new Date().toISOString().slice(0, 7));
  const [reporting, setReporting] = useState(() => branding.customFields?.reporting || {});
  const [approvalPolicy, setApprovalPolicy] = useState(() => ({
    ...DEFAULT_APPROVAL_POLICY, ...(branding.customFields?.approvalPolicy || {})
  }));

  useEffect(() => {
    async function loadRules() {
      setLoadingRules(true);
      try {
        const data = await fetchAutomationRules();
        setRules(Array.isArray(data) ? data : []);
        setAutomationStatus(await fetchAutomationStatus());
      } catch (err) {
        console.warn('Could not load automation rules:', err);
      } finally {
        setLoadingRules(false);
      }
    }
    if (activeTab === 'automation') {
      loadRules();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== 'messaging') return;
    let active = true;
    setLoadingMessaging(true);
    setMessagingError('');
    fetchMessagingSettings()
      .then((data) => {
        if (!active) return;
        setMessagingSettings({
          whatsappEnabled: data?.whatsappEnabled !== false,
          emailEnabled: data?.emailEnabled !== false,
        });
      })
      .catch((err) => {
        if (active) setMessagingError(err.message || 'Could not load messaging settings.');
      })
      .finally(() => {
        if (active) setLoadingMessaging(false);
      });
    return () => { active = false; };
  }, [activeTab]);

  const handleToggleMessaging = async (key) => {
    if (savingMessaging) return;
    const previous = messagingSettings;
    const next = { ...previous, [key]: !previous[key] };
    setMessagingSettings(next);
    setSavingMessaging(true);
    setMessagingError('');
    try {
      const saved = await updateMessagingSettings(next);
      setMessagingSettings({
        whatsappEnabled: saved?.whatsappEnabled !== false,
        emailEnabled: saved?.emailEnabled !== false,
      });
      await onMessagingSettingsChanged?.();
      toast.success(`${key === 'whatsappEnabled' ? 'WhatsApp' : 'Email'} ${next[key] ? 'enabled' : 'disabled'} workspace-wide`);
    } catch (err) {
      setMessagingSettings(previous);
      setMessagingError(err.message || 'Could not update messaging settings.');
      toast.error(err.message || 'Could not update messaging settings.');
    } finally {
      setSavingMessaging(false);
    }
  };

  const handleSaveBranding = async (e) => {
    e.preventDefault();
    await onUpdateBranding(brandingForm);
    setSavedSuccess(true);
    toast.success('Branding settings saved successfully');
    setTimeout(() => setSavedSuccess(false), 2000);
  };

  const handleAddStage = async () => {
    if (!newStageName.trim()) return;
    await onCreateStage({
      name: newStageName,
      color: newStageColor,
      category: 'Pipeline',
      pipelineId: settingsPipelineId,
    });
    setNewStageName('');
    toast.success('New pipeline stage added');
  };

  const handleCreatePipeline = async event => {
    event.preventDefault();
    if (!newPipelineName.trim()) return;
    try {
      const created = await onCreatePipeline({ name: newPipelineName.trim() });
      setSettingsPipelineId(created.id);
      setNewPipelineName('');
    } catch (error) { toast.error(error.message || 'Could not create pipeline'); }
  };

  const handleQualificationChange = async (stageCode, field, checked) => {
    const current = settingsPipeline?.qualificationRules || {};
    const fields = current[stageCode] || [];
    const next = checked ? [...new Set([...fields, field])] : fields.filter(item => item !== field);
    try {
      await onUpdatePipeline(settingsPipelineId, {
        qualificationRules: { ...current, [stageCode]: next }
      });
    } catch (error) { toast.error(error.message || 'Could not save qualification rule'); }
  };

  const handleUpdateStageName = async (id, name) => {
    await onUpdateStage(id, { name });
  };

  const handleRuleChange = (ruleId, field, value) => {
    setRules(prev => prev.map(r => r.id === ruleId ? { ...r, [field]: value } : r));
  };

  const handleSaveRules = async () => {
    setSavingRules(true);
    try {
      await updateAutomationRules(rules);
      toast.success('Automatic follow-up rules updated successfully');
    } catch (err) {
      toast.error(err.message || 'Failed to save automation rules');
    } finally {
      setSavingRules(false);
    }
  };

  const handleSaveForecast = async () => {
    try {
      const updated = await onUpdateBranding({
        customFields: { ...(branding.customFields || {}), reporting }
      });
      setBrandingForm(updated);
      toast.success('Forecast settings saved');
    } catch (error) {
      toast.error(error.message || 'Could not save forecast settings');
    }
  };

  const handleSaveApprovalPolicy = async () => {
    try {
      const updated = await onUpdateBranding({
        customFields: { ...(branding.customFields || {}), approvalPolicy }
      });
      setBrandingForm(updated);
      toast.success('Approval rules saved');
    } catch (error) {
      toast.error(error.message || 'Could not save approval rules');
    }
  };

  return (
    <div className="p-4 sm:p-5 md:p-6 space-y-4 bg-[var(--canvas)] min-h-screen text-[var(--ink)]">
      
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex items-baseline gap-2.5">
          <h1 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">Settings</h1>
          <span className="hidden sm:inline text-xs text-[var(--ink-muted)]">Branding, stages, follow-ups and targets</span>
        </div>
      </div>

      {/* Settings Navigation Tabs */}
      <div
        ref={settingsTabsRef}
        role="tablist"
        aria-label="Settings sections"
        className="relative flex items-center gap-2 border-b border-[var(--border)] pb-2 overflow-x-auto no-scrollbar"
      >
        {settingsTabBox.ready && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-0 top-0 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-2xs transition-[transform,width] duration-[260ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none"
            style={{
              width: `${settingsTabBox.width}px`,
              transform: `translateX(${settingsTabBox.left}px)`,
            }}
          />
        )}
        {[
          { id: 'branding', label: 'Branding' },
          { id: 'stages', label: 'Pipeline stages' },
          { id: 'automation', label: 'Follow-ups', icon: true },
          { id: 'messaging', label: 'Messaging' },
          { id: 'approvals', label: 'Approvals' },
          { id: 'forecast', label: 'Forecast & Targets' },
          { id: 'links', label: 'Repair links' },
          { id: 'reset', label: 'Demo data', danger: true },
        ].map(tab => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => selectTab(tab.id)}
              className={`relative z-10 px-4 py-2 rounded-xl text-xs font-bold transition-colors duration-[140ms] whitespace-nowrap active:transform-none ${
                tab.icon ? 'flex items-center gap-1.5' : ''
              } ${
                selected
                  ? tab.danger
                    ? 'text-[var(--danger)]'
                    : 'text-[var(--primary)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {tab.icon && <Sparkles className="w-3.5 h-3.5 text-[var(--primary)]" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div key={activeTab} style={{ '--dir': tabDir }} className="crm-tab-panel space-y-6">
      {/* Branding Settings Form */}
      {activeTab === 'branding' && (
        <form onSubmit={handleSaveBranding} className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-xl max-w-2xl space-y-4 text-xs text-[var(--ink)] shadow-[0_1px_2px_rgba(18,22,28,0.06)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <h3 className="font-display font-bold text-sm text-[var(--ink)] flex items-center gap-2">
              <Palette className="w-4 h-4 text-[var(--primary)]" />
              <span>White-Label Branding Config</span>
            </h3>
            {savedSuccess && (
              <span className="text-[var(--success)] font-bold text-xs flex items-center gap-1 font-mono">
                <Check className="w-4 h-4" />
                Saved successfully!
              </span>
            )}
          </div>

          <div>
            <label className="block text-[var(--ink-muted)] font-semibold mb-1">CRM App Name *</label>
            <input
              type="text"
              required
              value={brandingForm.appName}
              onChange={(e) => setBrandingForm({ ...brandingForm, appName: e.target.value })}
              className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div>
            <label className="block text-[var(--ink-muted)] font-semibold mb-1">Tagline / Subtitle</label>
            <input
              type="text"
              value={brandingForm.tagline}
              onChange={(e) => setBrandingForm({ ...brandingForm, tagline: e.target.value })}
              className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[var(--ink-muted)] font-semibold mb-1">Primary Brand Color</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={brandingForm.primaryColor}
                  onChange={(e) => setBrandingForm({ ...brandingForm, primaryColor: e.target.value })}
                  className="w-10 h-10 rounded-xl border-0 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={brandingForm.primaryColor}
                  onChange={(e) => setBrandingForm({ ...brandingForm, primaryColor: e.target.value })}
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] font-mono focus:outline-none focus:border-[var(--primary)]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[var(--ink-muted)] font-semibold mb-1">
                Default Repeat Order Cycle (Days)
              </label>
              <input
                type="number"
                value={brandingForm.defaultRecurrenceDays}
                onChange={(e) => setBrandingForm({ ...brandingForm, defaultRecurrenceDays: Number(e.target.value) })}
                className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] font-mono focus:outline-none focus:border-[var(--primary)]"
              />
            </div>
          </div>

          <div className="border-t border-[var(--border)] pt-4">
            <h3 className="mb-3 text-sm font-bold text-[var(--ink)]">Recurring lead follow-ups</h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs font-semibold text-[var(--ink-muted)]">Due after cycle ends (days)
                <input type="number" min="0" max="3650" step="1" value={brandingForm.recurringFollowUpDueDays ?? 2}
                  onChange={event => setBrandingForm({ ...brandingForm, recurringFollowUpDueDays: Number(event.target.value) })}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] p-2.5 text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]" />
              </label>
              <label className="text-xs font-semibold text-[var(--ink-muted)]">Reminder interval (days)
                <input type="number" min="1" max="3650" step="1" value={brandingForm.recurringFollowUpReminderDays ?? 1}
                  onChange={event => setBrandingForm({ ...brandingForm, recurringFollowUpReminderDays: Number(event.target.value) })}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] p-2.5 text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]" />
              </label>
              <label className="text-xs font-semibold text-[var(--ink-muted)]">Escalate after overdue (days)
                <input type="number" min="1" max="3650" step="1" value={brandingForm.recurringFollowUpEscalationDays ?? 3}
                  onChange={event => setBrandingForm({ ...brandingForm, recurringFollowUpEscalationDays: Number(event.target.value) })}
                  className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--canvas)] p-2.5 text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]" />
              </label>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border)] flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold rounded-full text-xs shadow-2xs flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
            >
              <Save className="w-4 h-4" />
              <span>Save Branding Settings</span>
            </button>
          </div>
        </form>
      )}

      {/* Stages Customizer Tab */}
      {activeTab === 'stages' && (
        <div className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-xl max-w-2xl space-y-4 text-xs text-[var(--ink)] shadow-[0_1px_2px_rgba(18,22,28,0.06)]">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="font-display font-bold text-sm text-[var(--ink)] flex items-center gap-2">
              <Kanban className="w-4 h-4 text-[var(--primary)]" />
              <span>Customize Pipeline Stages</span>
            </h3>
            <p className="text-[var(--ink-muted)] mt-1 font-medium">
              Rename, change stage colors, or append customized pipeline stages for client industry needs.
            </p>
          </div>

          <div className="space-y-2">
            <label htmlFor="settings-pipeline" className="block font-semibold text-[var(--ink-muted)]">Pipeline</label>
            <select id="settings-pipeline" value={settingsPipelineId} onChange={event => setSettingsPipelineId(event.target.value)}
              className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]">
              {pipelines.map(pipeline => <option key={pipeline.id} value={pipeline.id}>{pipeline.name}</option>)}
            </select>
          </div>

          <form onSubmit={handleCreatePipeline} className="flex flex-col sm:flex-row gap-2 border-b border-[var(--border)] pb-4">
            <label htmlFor="new-pipeline-name" className="sr-only">New pipeline name</label>
            <input id="new-pipeline-name" value={newPipelineName} onChange={event => setNewPipelineName(event.target.value)}
              placeholder="New pipeline name" maxLength={80}
              className="flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]" />
            <button type="submit" disabled={!newPipelineName.trim()}
              className="rounded-full bg-[var(--primary)] px-4 py-2 font-bold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[var(--primary)]">
              Create pipeline
            </button>
          </form>

          <div className="space-y-2">
            {pipelineStages.map(stg => (
              <div key={stg.id} className="flex items-center gap-3 p-2 bg-[var(--canvas)] border border-[var(--border)] rounded-xl">
                <input
                  type="color"
                  value={stg.color}
                  onChange={(e) => onUpdateStage(stg.id, { color: e.target.value })}
                  className="w-7 h-7 rounded border-0 cursor-pointer bg-transparent"
                />
                <input
                  type="text"
                  value={stg.name}
                  onChange={(e) => handleUpdateStageName(stg.id, e.target.value)}
                  className="flex-1 bg-[var(--surface)] border border-[var(--border)] rounded-lg p-2 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-semibold"
                />
                <span className="text-[10px] text-[var(--ink-muted)] uppercase font-mono px-2 py-1 bg-[var(--surface)] rounded border border-[var(--border)]">
                  {stg.category}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-2 border-t border-[var(--border)] pt-4">
            <h4 className="font-bold text-sm">Required before a stage change</h4>
            <p className="text-[var(--ink-muted)]">Choose the customer details needed before entering each stage in this pipeline.</p>
            {pipelineStages.filter(stage => !['Won', 'Lost'].includes(stage.category)).map(stage => (
              <div key={stage.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-[var(--canvas)] p-3">
                <span className="min-w-32 font-semibold">{stage.name}</span>
                {[['contactId', 'Contact'], ['companyId', 'Company'], ['expectedCloseDate', 'Close date']].map(([field, label]) => (
                  <label key={field} className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={Boolean(settingsPipeline?.qualificationRules?.[stage.code]?.includes(field))}
                      onChange={event => handleQualificationChange(stage.code, field, event.target.checked)} />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            ))}
          </div>

          {/* Add New Stage */}
          <div className="pt-3 border-t border-[var(--border)] flex items-center gap-2">
            <input
              type="color"
              value={newStageColor}
              onChange={(e) => setNewStageColor(e.target.value)}
              className="w-9 h-9 rounded border-0 cursor-pointer bg-transparent"
            />
            <input
              type="text"
              value={newStageName}
              onChange={(e) => setNewStageName(e.target.value)}
              placeholder="e.g. Technical Audit / Lab Testing"
              className="flex-1 bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
            />
            <button
              onClick={handleAddStage}
              className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold rounded-full shrink-0 shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
            >
              Add Stage
            </button>
          </div>
        </div>
      )}

      {/* Admin Messaging Toggles (WhatsApp & Email) */}
      {activeTab === 'messaging' && (
        <div className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-2xl max-w-2xl space-y-5 text-xs text-[var(--ink)] shadow-[0_1px_2px_rgba(18,22,28,0.06)]">
          <div className="border-b border-[var(--border)] pb-3">
            <h3 className="font-display font-bold text-sm text-[var(--ink)] flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[var(--primary)]" aria-hidden="true" />
              <span>Messaging Channels</span>
            </h3>
            <p className="text-[var(--ink-muted)] mt-1 leading-relaxed">
              Turn WhatsApp or Email outreach on or off for all users. Changes persist in the database and are enforced on both the backend API and the UI. Disabling a channel never affects leads, deals, calls, tasks, or stage transitions.
            </p>
          </div>

          {messagingError && (
            <div role="alert" className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
              {messagingError}
            </div>
          )}

          {loadingMessaging ? (
            <p className="text-xs text-[var(--ink-muted)]">Loading messaging settings…</p>
          ) : (
            <div className="space-y-3">
              {[
                {
                  key: 'whatsappEnabled',
                  label: 'WhatsApp Ice-Breaker',
                  description: 'Allows reps to open stage-aware WhatsApp drafts and log WhatsApp messages.',
                  icon: MessageCircle,
                  enabled: messagingSettings.whatsappEnabled,
                },
                {
                  key: 'emailEnabled',
                  label: 'Email Draft & Logging',
                  description: 'Allows reps to open stage-aware Gmail / mail drafts and log outbound emails.',
                  icon: Mail,
                  enabled: messagingSettings.emailEnabled,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] px-4 py-3.5"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface)] text-[var(--primary-ink,var(--primary))]">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[var(--ink)]">{item.label}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.enabled ? 'bg-[var(--success-bg)] text-[var(--success)]' : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'}`}>
                            {item.enabled ? 'ON' : 'OFF'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.enabled}
                      aria-label={`Toggle ${item.label}`}
                      disabled={savingMessaging}
                      onClick={() => handleToggleMessaging(item.key)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 shrink-0 ${item.enabled
                          ? 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]'
                          : 'bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                        }`}
                    >
                      {item.enabled ? <ToggleRight className="w-4 h-4" aria-hidden="true" /> : <ToggleLeft className="w-4 h-4" aria-hidden="true" />}
                      <span>{item.enabled ? 'Enabled' : 'Disabled'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Automatic Follow-up Rules Tab */}
      {activeTab === 'automation' && (
        <div className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-xl max-w-3xl space-y-5 text-xs text-[var(--ink)] shadow-[0_1px_2px_rgba(18,22,28,0.06)]">
          <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
            <div>
              <h3 className="font-display font-bold text-sm text-[var(--ink)] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                <span>Follow-up rules</span>
              </h3>
              <p className="text-[var(--ink-muted)] mt-1 font-medium">
                Configure auto-task rules triggered when leads are created, samples sent, proposals submitted, or renewals approach.
              </p>
            </div>

            <button
              onClick={handleSaveRules}
              disabled={savingRules}
              className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white font-bold rounded-full text-xs shadow-2xs flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              {savingRules ? <RefreshCw className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Rules</span>
            </button>
          </div>

          {automationStatus && (
            <div className="rounded-xl bg-[var(--canvas)] p-4 border border-[var(--border)] text-sm" role="status">
              <p className="font-semibold">Renewal worker: {automationStatus.renewal?.status || 'waiting for first run'}</p>
              {automationStatus.renewal?.nextRunAt && <p className="text-[var(--ink-muted)] mt-1">Next run: {new Date(automationStatus.renewal.nextRunAt).toLocaleString()}</p>}
              {automationStatus.renewal?.lastError && <p className="text-[var(--danger)] mt-1">Last error: {automationStatus.renewal.lastError}</p>}
              {automationStatus.failedFollowUps?.length > 0 && (
                <p className="text-[var(--danger)] mt-1">{automationStatus.failedFollowUps.length} follow-up job(s) waiting to retry.</p>
              )}
            </div>
          )}

          {loadingRules && !rules.length ? (
            <SettingsRulesSkeleton />
          ) : (
            <div className="space-y-4">
              {rules.map((rule) => (
                <div 
                  key={rule.id}
                  className={`p-4 rounded-xl border transition-[transform,opacity] space-y-3 ${
                    rule.isActive 
                      ? 'bg-[var(--surface-tint)] border-[#CAD2DB] shadow-2xs' 
                      : 'bg-[var(--canvas)] border-[var(--border)] opacity-60'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-sm text-[var(--ink)]">{rule.name}</span>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--primary-subtle)] text-[var(--primary)] border border-[var(--primary-border)]">
                          Trigger: {rule.triggerEvent}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--ink-muted)]">{rule.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRuleChange(rule.id, 'isActive', !rule.isActive)}
                      className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors ${
                        rule.isActive
                          ? 'bg-[var(--success-bg)] text-[var(--success)] border border-[var(--success-border)]'
                          : 'bg-[var(--canvas)] text-[var(--ink-muted)] border border-[var(--border)]'
                      }`}
                    >
                      {rule.isActive ? <ToggleRight className="w-4 h-4 text-[var(--success)]" /> : <ToggleLeft className="w-4 h-4 text-[var(--ink-muted)]" />}
                      <span>{rule.isActive ? 'Active' : 'Disabled'}</span>
                    </button>
                  </div>

                  {rule.isActive && (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[var(--border)]/60">
                      <div>
                        <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                          Due Date Offset (Days)
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="90"
                          value={rule.offsetDays}
                          onChange={(e) => handleRuleChange(rule.id, 'offsetDays', Number(e.target.value))}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2 text-xs font-mono font-bold text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                          Task Type
                        </label>
                        <select
                          value={rule.taskType}
                          onChange={(e) => handleRuleChange(rule.id, 'taskType', e.target.value)}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        >
                          <option value="Call">Call</option>
                          <option value="Meeting">Meeting</option>
                          <option value="Email">Email</option>
                          <option value="Sample Follow-up">Sample Follow-up</option>
                          <option value="Proposal Review">Proposal Review</option>
                          <option value="Renewal Check-in">Renewal Check-in</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                          Task Priority
                        </label>
                        <select
                          value={rule.priority}
                          onChange={(e) => handleRuleChange(rule.id, 'priority', e.target.value)}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        >
                          <option value="Urgent">Urgent</option>
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>

                      <div className="md:col-span-3">
                        <label className="block text-[11px] font-bold text-[var(--ink-muted)] mb-1">
                          Task Title Template <span className="text-[10px] font-normal font-mono">(Placeholders: &#123;&#123;entityName&#125;&#125;, &#123;&#123;contactName&#125;&#125;, &#123;&#123;companyName&#125;&#125;)</span>
                        </label>
                        <input
                          type="text"
                          value={rule.taskTitleTemplate}
                          onChange={(e) => handleRuleChange(rule.id, 'taskTitleTemplate', e.target.value)}
                          className="w-full bg-[var(--surface)] border border-[var(--border)] rounded-xl p-2 text-xs text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Reset Demo Data Tab */}
      {activeTab === 'approvals' && (
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 sm:p-6 max-w-2xl space-y-5">
          <div>
            <h2 className="font-display text-lg font-bold">Coordinator approval rules</h2>
            <p className="text-sm text-[var(--ink-muted)] mt-1">Choose when a rep’s stage change needs review.</p>
          </div>
          <label className="flex items-start gap-3 text-sm">
            <input type="checkbox" checked={approvalPolicy.alwaysRequireReview}
              onChange={event => setApprovalPolicy(previous => ({ ...previous, alwaysRequireReview: event.target.checked }))}
              className="mt-1" />
            <span><strong>Review every advance</strong><br /><span className="text-[var(--ink-muted)]">Turn this off to review only the exceptions below.</span></span>
          </label>
          <div className="grid sm:grid-cols-2 gap-4">
            <label className="text-sm font-semibold">Deal value needing review
              <input type="number" min="0" step="1" value={approvalPolicy.largeDealThreshold}
                onChange={event => setApprovalPolicy(previous => ({ ...previous, largeDealThreshold: Number(event.target.value) }))}
                className="block mt-1 w-full rounded-lg border border-[var(--border)] p-2.5 text-base font-normal" />
            </label>
            <label className="text-sm font-semibold">Discount needing review (%)
              <input type="number" min="0" max="100" step="1" value={approvalPolicy.discountThresholdPercent}
                onChange={event => setApprovalPolicy(previous => ({ ...previous, discountThresholdPercent: Number(event.target.value) }))}
                className="block mt-1 w-full rounded-lg border border-[var(--border)] p-2.5 text-base font-normal" />
            </label>
          </div>
          <label className="flex items-center gap-3 text-sm">
            <input type="checkbox" checked={approvalPolicy.requireIncompleteChecklist}
              onChange={event => setApprovalPolicy(previous => ({ ...previous, requireIncompleteChecklist: event.target.checked }))} />
            Review when a required stage answer is missing
          </label>
          {approvalPolicy.requireIncompleteChecklist && (
            <div className="grid sm:grid-cols-2 gap-3">
              {stages.filter(stage => !['Won', 'Lost'].includes(stage.category)).map(stage => (
                <label key={stage.id} className="text-sm font-semibold">
                  {stage.name} required answers
                  <input type="text" defaultValue={(approvalPolicy.requiredAnswersByStage?.[stage.id] || []).join(', ')}
                    onBlur={event => setApprovalPolicy(previous => ({ ...previous,
                      requiredAnswersByStage: { ...(previous.requiredAnswersByStage || {}),
                        [stage.id]: event.target.value.split(',').map(value => value.trim()).filter(Boolean) }
                    }))}
                    placeholder="Separate checklist labels with commas"
                    className="block mt-1 w-full rounded-lg border border-[var(--border)] p-2.5 text-base font-normal" />
                </label>
              ))}
            </div>
          )}
          <p className="text-xs text-[var(--ink-muted)]">Existing review requests remain pending until a coordinator decides them.</p>
          <button type="button" onClick={handleSaveApprovalPolicy}
            className="rounded-lg bg-[var(--primary)] text-white px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]">
            Save approval rules
          </button>
        </section>
      )}

      {activeTab === 'forecast' && (
        <section className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 sm:p-6 max-w-3xl space-y-6">
          <div>
            <h2 className="font-display text-lg font-bold">Forecast &amp; sales targets</h2>
            <p className="text-sm text-[var(--ink-muted)] mt-1">Set the chance of closing at each stage and a monthly target for each rep.</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {stages.filter(stage => !['Won', 'Lost'].includes(stage.category)).map(stage => (
              <label key={stage.id} className="text-sm font-semibold text-[var(--ink)]">
                {stage.name} probability (%)
                <input type="number" min="0" max="100" step="1"
                  value={reporting.probabilities?.[stage.id] ?? defaultStageProbability(stage)}
                  onChange={event => setReporting(previous => ({ ...previous,
                    probabilities: { ...(previous.probabilities || {}), [stage.id]: Number(event.target.value) }
                  }))}
                  className="block mt-1 w-full rounded-lg border border-[var(--border)] p-2.5 text-base font-normal" />
              </label>
            ))}
          </div>
          <div className="border-t border-[var(--border)] pt-5">
            <label className="text-sm font-semibold">Target month
              <input type="month" value={forecastMonth} onChange={event => setForecastMonth(event.target.value)}
                className="block mt-1 rounded-lg border border-[var(--border)] p-2.5 text-base font-normal" />
            </label>
            <div className="grid sm:grid-cols-2 gap-3 mt-4">
              {users.filter(user => user.active && user.role === 'Sales Rep').map(user => (
                <label key={user.id} className="text-sm font-semibold">
                  {user.name} target
                  <input type="number" min="0" step="1"
                    value={reporting.targets?.[forecastMonth]?.[user.id] ?? 0}
                    onChange={event => setReporting(previous => ({ ...previous,
                      targets: { ...(previous.targets || {}),
                        [forecastMonth]: { ...(previous.targets?.[forecastMonth] || {}), [user.id]: Number(event.target.value) } }
                    }))}
                    className="block mt-1 w-full rounded-lg border border-[var(--border)] p-2.5 text-base font-normal" />
                </label>
              ))}
            </div>
          </div>
          <button type="button" onClick={handleSaveForecast}
            className="rounded-lg bg-[var(--primary)] text-white px-4 py-2.5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]">
            Save forecast settings
          </button>
        </section>
      )}

      {activeTab === 'links' && <ReferenceRepairView records={records} onResolved={onHistoricalLinkResolved} />}

      {activeTab === 'reset' && (
        <div className="space-y-6 max-w-2xl">
          {/* Reset Demo Data */}
          <div className="bg-[var(--surface)] border border-[var(--border)] p-6 rounded-xl space-y-4 text-xs text-[var(--ink)] shadow-[0_1px_2px_rgba(18,22,28,0.06)]">
            <div className="border-b border-[var(--border)] pb-3">
              <h3 className="font-display font-bold text-sm text-[var(--danger)] flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-[var(--danger)]" />
                <span>Reset Application State to Seed Demo Data</span>
              </h3>
              <p className="text-[var(--ink-muted)] mt-1 font-medium">
                Restores default demo employees, companies, contacts, leads, deals, and activity logs.
              </p>
            </div>

            <button
              onClick={onResetDemoData}
              className="px-5 py-2.5 bg-[var(--danger)] hover:bg-[#78231E] text-white font-bold rounded-full text-xs flex items-center gap-2 shadow-2xs transition-colors focus-visible:outline-2 focus-visible:outline-[var(--danger)]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset Demo Data</span>
            </button>
          </div>
        </div>
      )}
      </div>

    </div>
  );
};
