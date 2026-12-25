import React, { useRef, useState } from 'react';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import { 
  Users2, 
  Plus, 
  Edit3, 
  LayoutGrid,
  List,
  Link2,
  Copy,
  Check,
  X 
} from 'lucide-react';
import { toast } from 'sonner';
import { createAccountInvitation } from '../api/crmClient.js';
import { formatCurrency } from '../utils/crmHelpers.js';

const avatarColors = ['#DDEBF2', '#F6E3C5', '#E4DDF4', '#DDEEDB', '#F3D8DE', '#DCE5F7', '#F1E6D2'];

const getInitials = name => String(name || '?')
  .trim()
  .split(/\s+/)
  .filter(Boolean)
  .slice(0, 2)
  .map(part => part[0].toUpperCase())
  .join('') || '?';

const getAvatarColor = user => {
  const value = `${user.id || ''}:${user.name || ''}`;
  const hash = [...value].reduce((total, character) => total + character.charCodeAt(0), 0);
  return avatarColors[hash % avatarColors.length];
};

const ROLE_ORDER = { Admin: 0, Coordinator: 1, 'Sales Rep': 2 };
const ROLE_FILTERS = ['All', 'Admin', 'Coordinator', 'Sales Rep'];
const displayRole = (role) => (role === 'Manager' ? 'Coordinator' : role);

const getRoleBadgeClass = (role) => {
  const normalized = displayRole(role);
  if (normalized === 'Admin') {
    return 'bg-[#7C3AED]/12 text-[#6D28D9] dark:bg-[#A78BFA]/16 dark:text-[#C4B5FD]';
  }
  if (normalized === 'Coordinator') {
    return 'bg-[#0D9488]/12 text-[#0F766E] dark:bg-[#2DD4BF]/16 dark:text-[#5EEAD4]';
  }
  return 'bg-[var(--surface-muted)] text-[var(--ink-muted)]';
};

export const EmployeesView = ({
  ownerStats = [],
  users,
  leads,
  deals,
  currentUser,
  onCreateUser,
  onUpdateUser,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showInactiveUsers, setShowInactiveUsers] = useState(false);
  const [viewMode, setViewMode] = useState('list');
  const [roleFilter, setRoleFilter] = useState('All');
  const viewTabsRef = useRef(null);
  const viewTabBox = useSlidingIndicator(viewTabsRef, viewMode);
  const inactiveUserCount = users.filter(user => user.active === false).length;
  const activeFilteredUsers = showInactiveUsers ? users : users.filter(user => user.active !== false);
  const roleCounts = activeFilteredUsers.reduce((acc, u) => {
    const r = displayRole(u.role);
    acc[r] = (acc[r] || 0) + 1;
    return acc;
  }, {});
  const visibleUsers = activeFilteredUsers
    .filter(user => roleFilter === 'All' || displayRole(user.role) === roleFilter)
    .sort((a, b) => {
      const rankDiff = (ROLE_ORDER[displayRole(a.role)] ?? 99) - (ROLE_ORDER[displayRole(b.role)] ?? 99);
      return rankDiff !== 0 ? rankDiff : String(a.name || '').localeCompare(String(b.name || ''));
    });

  const getMemberMetrics = (u) => {
    const empLeads = leads.filter(l => l.ownerId === u.id);
    const empDeals = deals.filter(d => d.ownerId === u.id);
    const workload = ownerStats.find(row => row.id === u.id);
    return {
      leadsCount: workload?.leads ?? empLeads.filter(l => !l.isRecurring && !empDeals.some(d => d.leadId === l.id)).length,
      recurringCount: workload?.recurring ?? empLeads.filter(l => l.isRecurring && !empDeals.some(d => d.leadId === l.id && !['Won', 'Lost'].includes(d.status))).length,
      dealsCount: workload?.deals ?? empDeals.length,
      pipelineValue: workload?.value ?? empDeals.reduce((sum, d) => sum + d.value, 0),
    };
  };

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Sales Rep',
    active: true,
    timeZone: 'UTC',
    monthlyTarget: '',
  });
  const [inviteLink, setInviteLink] = useState('');
  const [inviteExpiresAt, setInviteExpiresAt] = useState('');
  const [isGeneratingInvite, setIsGeneratingInvite] = useState(false);
  const [inviteCopied, setInviteCopied] = useState(false);
  const [isSavingMember, setIsSavingMember] = useState(false);

  const handleOpenAdd = () => {
    setEditingUser(null);
    setInviteLink('');
    setInviteExpiresAt('');
    setInviteCopied(false);
    setFormData({ name: '', email: '', role: 'Sales Rep', active: true, timeZone: 'UTC', monthlyTarget: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user) => {
    setEditingUser(user);
    setInviteLink('');
    setInviteExpiresAt('');
    setInviteCopied(false);
    setFormData({ ...user, active: user.active !== false, role: displayRole(user.role), monthlyTarget: user.monthlyTarget ?? '' });
    setIsModalOpen(true);
  };

  const handleGenerateInvite = async () => {
    if (!editingUser || editingUser.active === false || isGeneratingInvite) return;
    setIsGeneratingInvite(true);
    setInviteCopied(false);
    try {
      const res = await createAccountInvitation(editingUser.id);
      if (res?.token) {
        const url = `${window.location.origin}/#invite=${res.token}`;
        setInviteLink(url);
        setInviteExpiresAt(res.expiresAt || '');
        toast.success('One-time invite link generated (valid 48 hours)');
      }
    } catch (err) {
      toast.error(err.message || 'Could not generate invite link');
    } finally {
      setIsGeneratingInvite(false);
    }
  };

  const handleCopyInvite = async () => {
    if (!inviteLink) return;
    try {
      await navigator.clipboard.writeText(inviteLink);
      setInviteCopied(true);
      toast.success('Invite link copied to clipboard');
      setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      toast.error('Copy failed — select and copy the link manually');
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSavingMember) return;
    if (!formData.name || !formData.email) return;
    const rawTarget = String(formData.monthlyTarget ?? '').trim();
    const monthlyTarget = rawTarget === '' ? null : Number(rawTarget);
    const { avatarUrl: _ignoredAvatar, ...safeForm } = formData;
    const payload = {
      ...safeForm,
      monthlyTarget: Number.isFinite(monthlyTarget) ? monthlyTarget : null,
    };
    setIsSavingMember(true);
    try {
      if (editingUser) {
        await onUpdateUser(editingUser.id, payload);
      } else {
        await onCreateUser(payload);
      }
      setIsModalOpen(false);
    } catch {
      // The parent handler shows the API error and leaves this form open.
    } finally {
      setIsSavingMember(false);
    }
  };

  return (
    <div className="px-2.5 py-2.5 md:px-[10px] md:py-3 space-y-3 bg-[var(--canvas)] min-h-screen text-[var(--ink)]">
      
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div className="flex items-baseline gap-2.5">
          <h1 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">Team & workload</h1>
          <span className="text-[11px] text-[var(--ink-muted)]">{activeFilteredUsers.length} members</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            ref={viewTabsRef}
            role="group"
            aria-label="Member view mode"
            className="relative inline-flex items-center gap-0.5 rounded-full bg-[var(--surface-muted)] p-0.5"
          >
            {viewTabBox.ready && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 rounded-full bg-[var(--surface)] shadow-xs transition-[transform,width] duration-[260ms] ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none"
                style={{
                  width: `${viewTabBox.width}px`,
                  transform: `translateX(${viewTabBox.left}px)`,
                }}
              />
            )}
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`relative z-10 inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors duration-[140ms] active:transform-none cursor-pointer ${
                viewMode === 'list'
                  ? 'text-[var(--primary-ink,var(--primary))]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              aria-pressed={viewMode === 'cards'}
              className={`relative z-10 inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors duration-[140ms] active:transform-none cursor-pointer ${
                viewMode === 'cards'
                  ? 'text-[var(--primary-ink,var(--primary))]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cards</span>
            </button>
          </div>
          {inactiveUserCount > 0 && currentUser.role === 'Admin' && (
            <button type="button" onClick={() => setShowInactiveUsers(value => !value)}
              className={'crm-toolbar-trigger' + (showInactiveUsers ? ' is-active' : '')}>
              {showInactiveUsers ? 'Hide inactive' : `Inactive (${inactiveUserCount})`}
            </button>
          )}
          {currentUser.role === 'Admin' && (
            <button
              type="button"
              onClick={handleOpenAdd}
              aria-label="Add Member"
              title="Add Member"
              className="crm-expand-btn crm-expand-btn--primary"
            >
              <Plus aria-hidden="true" />
              <span>Add Member</span>
            </button>
          )}
        </div>
      </div>

      {/* Role Filter Bar */}
      <div role="group" aria-label="Filter members by role" className="flex flex-wrap items-center gap-2">
        {ROLE_FILTERS.map((role) => {
          const count = role === 'All' ? activeFilteredUsers.length : (roleCounts[role] || 0);
          const active = roleFilter === role;
          return (
            <button
              key={role}
              type="button"
              onClick={() => setRoleFilter(role)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-[140ms] cursor-pointer ${
                active
                  ? 'border-[var(--primary)] bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              <span>{role}</span>
              <span className="font-mono text-[10px] opacity-80">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Team Members: List View (default) or Card View (5 per row on xl+) */}
      <div key={`${viewMode}:${roleFilter}`} style={{ '--dir': viewMode === 'list' ? 1 : -1 }} className="crm-tab-panel">
      {viewMode === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {visibleUsers.map(u => {
            const { leadsCount, recurringCount, dealsCount, pipelineValue } = getMemberMetrics(u);

            return (
              <div 
                key={u.id}
                className="bg-[var(--surface)] border border-[var(--border)] p-4 rounded-xl space-y-4 hover:border-[var(--primary)] transition-colors shadow-2xs flex flex-col justify-between min-w-0"
              >
                <div className="space-y-3 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        aria-label={`${u.name} avatar`}
                        title={u.name}
                        className="w-9 h-9 shrink-0 overflow-hidden rounded-full ring-2 ring-[var(--border)] flex items-center justify-center text-xs font-bold text-[#18181B]"
                        style={{ backgroundColor: getAvatarColor(u) }}
                      >
                        {u.avatarUrl ? (
                          <img src={u.avatarUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                        ) : (
                          getInitials(u.name)
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="font-display font-bold text-sm text-[var(--ink)] truncate">{u.name}</h3>
                          {u.active === false && <span className="shrink-0 rounded-full bg-[var(--canvas)] px-2 py-0.5 text-[9px] font-semibold text-[var(--ink-muted)]">Inactive</span>}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)] font-mono truncate">{u.email}</div>
                      </div>
                    </div>

                    {currentUser.role === 'Admin' && (
                      <button
                        onClick={() => handleOpenEdit(u)} aria-label={`Edit ${u.name}`}
                        className="shrink-0 text-[var(--ink-muted)] hover:text-[var(--ink)] p-1.5 rounded-lg hover:bg-[var(--canvas)]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[var(--border)]">
                    <span className="text-[var(--ink-muted)] font-medium">Role:</span>
                    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium leading-none ${getRoleBadgeClass(u.role)}`}>
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
                      {displayRole(u.role)}
                    </span>
                  </div>
                </div>

                {/* Workload Stats */}
                <div className="bg-[var(--canvas)] p-3 rounded-xl border border-[var(--border)] space-y-2 text-xs font-mono">
                  <div className="flex items-center justify-between text-[var(--ink-muted)]">
                    <span>Assigned Leads:</span>
                    <span className="font-bold text-[var(--ink)] tabular-nums">{leadsCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--ink-muted)]">
                    <span>Recurring:</span>
                    <span className="font-bold text-[var(--ink)] tabular-nums">{recurringCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--ink-muted)]">
                    <span>Active Deals:</span>
                    <span className="font-bold text-[var(--ink)] tabular-nums">{dealsCount}</span>
                  </div>
                  <div className="flex items-center justify-between text-[var(--ink-muted)] border-t border-[var(--border)] pt-2">
                    <span>Pipeline Value:</span>
                    <span className="font-extrabold text-[var(--success)] tabular-nums">{formatCurrency(pipelineValue)}</span>
                  </div>
                  {Number(u.monthlyTarget) > 0 && (
                    <div className="flex items-center justify-between text-[var(--ink-muted)]">
                      <span>Monthly Target:</span>
                      <span className="font-bold text-[var(--primary-ink,var(--primary))] tabular-nums">{formatCurrency(u.monthlyTarget)}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-x-auto shadow-2xs">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] text-[11px] font-mono uppercase tracking-wider text-[var(--ink-muted)] bg-[var(--canvas)]">
                <th className="py-3 px-4 font-semibold">Member</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold text-right">Assigned Leads</th>
                <th className="py-3 px-4 font-semibold text-right">Recurring</th>
                <th className="py-3 px-4 font-semibold text-right">Active Deals</th>
                <th className="py-3 px-4 font-semibold text-right">Pipeline Value</th>
                {currentUser.role === 'Admin' && <th className="py-3 px-4 font-semibold text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
              {visibleUsers.map(u => {
                const { leadsCount, recurringCount, dealsCount, pipelineValue } = getMemberMetrics(u);
                return (
                  <tr key={u.id} className="hover:bg-[var(--surface-tint)] transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          aria-label={`${u.name} avatar`}
                          title={u.name}
                          className="w-8 h-8 shrink-0 overflow-hidden rounded-full ring-1 ring-[var(--border)] flex items-center justify-center text-[11px] font-bold text-[#18181B]"
                          style={{ backgroundColor: getAvatarColor(u) }}
                        >
                          {u.avatarUrl ? (
                            <img src={u.avatarUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                          ) : (
                            getInitials(u.name)
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-sm text-[var(--ink)]">{u.name}</span>
                            {u.active === false && (
                              <span className="rounded-full bg-[var(--canvas)] px-2 py-0.5 text-[9px] font-semibold text-[var(--ink-muted)]">
                                Inactive
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[var(--ink-muted)] font-mono">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium leading-none ${getRoleBadgeClass(u.role)}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
                        {displayRole(u.role)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[var(--ink)] tabular-nums">
                      {leadsCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[var(--ink)] tabular-nums">
                      {recurringCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-[var(--ink)] tabular-nums">
                      {dealsCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-extrabold text-[var(--success)] tabular-nums">
                      {formatCurrency(pipelineValue)}
                    </td>
                    {currentUser.role === 'Admin' && (
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleOpenEdit(u)}
                          aria-label={`Edit ${u.name}`}
                          className="inline-flex items-center gap-1 text-[var(--ink-muted)] hover:text-[var(--ink)] px-2 py-1 rounded-lg hover:bg-[var(--canvas)]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      </div>

      {/* Add / Edit Employee Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-[var(--surface-tint)] border border-[var(--border)] rounded-xl max-w-md w-full p-6 space-y-4 shadow-[0_8px_24px_rgba(18,22,28,0.12)] text-[var(--ink)]">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <h2 className="font-display text-sm font-bold text-[var(--ink)]">
                {editingUser ? 'Edit Team Member' : 'Add Team Member'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Elena Rostova"
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                />
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="elena@company.com"
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] font-mono"
                />
                {formData.email.trim().length > 0 && (
                  <p className={`mt-1 text-[11px] font-medium transition-colors ${/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim()) ? 'text-[var(--success)]' : 'text-[var(--warning-text)]'}`}>
                    {/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim()) ? '✓ Valid work email' : 'Enter a valid email address'}
                  </p>
                )}
              </div>

              {!editingUser && (
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--canvas)] px-3 py-2.5 text-xs text-[var(--ink-muted)]">
                  Default password is <strong className="font-mono text-[var(--ink)]">123456</strong>. The user can change it anytime from their Profile.
                </div>
              )}

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                >
                  <option value="Sales Rep">Sales Rep</option>
                  <option value="Coordinator">Coordinator</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1" htmlFor="member-time-zone">Time zone</label>
                <input id="member-time-zone" type="text" maxLength={64} required value={formData.timeZone || 'UTC'}
                  onChange={event => setFormData({ ...formData, timeZone: event.target.value })}
                  placeholder="e.g. Asia/Kolkata"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-2.5 text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]" />
                <p className="mt-1 text-[11px] text-[var(--ink-muted)]">Use an IANA zone such as America/Los_Angeles or Europe/London.</p>
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1" htmlFor="member-monthly-target">Monthly revenue target (optional)</label>
                <input id="member-monthly-target" type="number" min="0" step="1000" value={formData.monthlyTarget ?? ''}
                  onChange={event => setFormData({ ...formData, monthlyTarget: event.target.value })}
                  placeholder="Leave blank if no quota"
                  className="w-full rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-2.5 text-[var(--ink)] font-mono focus:outline-none focus:border-[var(--primary)]" />
              </div>

              {editingUser && (
                <div className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <div className="font-semibold text-[var(--ink)]">Account status</div>
                      <p className="text-[11px] text-[var(--ink-muted)]">
                        {editingUser.id === currentUser.id
                          ? 'Use another Admin to deactivate your own account.'
                          : formData.active !== false
                            ? 'Active — user can sign in.'
                            : 'Inactive — user is signed out and cannot sign in.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={formData.active !== false}
                      aria-label="Account active status"
                      disabled={editingUser.id === currentUser.id}
                      onClick={() => setFormData({ ...formData, active: formData.active === false })}
                      className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-bold border transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                        formData.active !== false
                          ? 'bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]'
                          : 'bg-[var(--danger-bg)] text-[var(--danger)] border-[var(--danger-border)]'
                      }`}
                    >
                      {formData.active !== false ? 'Active' : 'Inactive'}
                    </button>
                  </div>

                  {editingUser.active !== false && formData.active !== false && (
                    <div className="border-t border-[var(--border)] pt-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[var(--ink)]">Password setup / invite link</span>
                        <button
                          type="button"
                          onClick={handleGenerateInvite}
                          disabled={isGeneratingInvite}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--primary-border)] bg-[var(--primary-subtle)] px-2.5 py-1 text-[11px] font-bold text-[var(--primary)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                          <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isGeneratingInvite ? 'Generating…' : inviteLink ? 'Regenerate Link' : 'Generate Invite Link'}</span>
                        </button>
                      </div>
                      {inviteLink && (
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              readOnly
                              value={inviteLink}
                              aria-label="One-time invitation link"
                              onFocus={(e) => e.target.select()}
                              className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[10px] text-[var(--ink)]"
                            />
                            <button
                              type="button"
                              onClick={handleCopyInvite}
                              aria-label="Copy invite link"
                              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ink)] hover:bg-[var(--border-subtle)] cursor-pointer"
                            >
                              {inviteCopied ? <Check className="w-3.5 h-3.5 text-[var(--success)]" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{inviteCopied ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                          {inviteExpiresAt && (
                            <p className="text-[10px] text-[var(--ink-muted)] font-mono">
                              Expires: {new Date(inviteExpiresAt).toLocaleString()}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <button
                  type="button"
                  disabled={isSavingMember}
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] rounded-full font-semibold border border-[var(--border)] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingMember}
                  className="px-5 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-full font-bold shadow-2xs disabled:opacity-50"
                >
                  {isSavingMember ? 'Saving…' : 'Save Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
