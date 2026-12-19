import React, { useState } from 'react';
import { 
  Users2, 
  Plus, 
  Edit3, 
  X 
} from 'lucide-react';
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
  const inactiveUserCount = users.filter(user => user.active === false).length;
  const visibleUsers = showInactiveUsers ? users : users.filter(user => user.active !== false);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    role: 'Sales Rep',
    active: true,
    timeZone: 'UTC',
    monthlyTarget: '',
  });

  const handleOpenAdd = () => {
    setEditingUser(null);
    setFormData({ name: '', email: '', role: 'Sales Rep', active: true, timeZone: 'UTC', monthlyTarget: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user) => {
    setEditingUser(user);
    setFormData({ ...user, password: '', monthlyTarget: user.monthlyTarget ?? '' });
    setIsModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.email) return;
    const rawTarget = String(formData.monthlyTarget ?? '').trim();
    const monthlyTarget = rawTarget === '' ? null : Number(rawTarget);
    const payload = {
      ...formData,
      monthlyTarget: Number.isFinite(monthlyTarget) ? monthlyTarget : null,
      password: formData.password || undefined,
    };
    try {
      if (editingUser) {
        await onUpdateUser(editingUser.id, payload);
      } else {
        await onCreateUser(payload);
      }
      setIsModalOpen(false);
    } catch {
      // The parent handler shows the API error and leaves this form open.
    }
  };

  return (
    <div className="p-6 md:p-8 space-y-6 bg-[var(--canvas)] min-h-screen text-[var(--ink)]">
      
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[var(--surface)] border border-[var(--border)] p-6 rounded-xl shadow-2xs">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[var(--ink)] flex items-center gap-2">
            <Users2 className="w-5 h-5 text-[var(--primary)]" />
            <span>Team & Workload Management</span>
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-1 font-medium">
            Admin team role assignments (Admin, Manager, Sales Rep) and workload distribution
          </p>
        </div>

        <div className="flex items-center gap-2">
          {inactiveUserCount > 0 && currentUser.role === 'Admin' && (
            <button type="button" onClick={() => setShowInactiveUsers(value => !value)}
              className="rounded-xl border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--canvas)]">
              {showInactiveUsers ? 'Hide inactive accounts' : `Show inactive accounts (${inactiveUserCount})`}
            </button>
          )}
          {currentUser.role === 'Admin' && (
            <button
              onClick={handleOpenAdd}
              className="px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-xl text-xs font-bold flex items-center gap-2 transition-colors shadow-2xs"
            >
              <Plus className="w-4 h-4 text-white" />
              <span>Add Team Member</span>
            </button>
          )}
        </div>
      </div>

      {/* Team Member Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {visibleUsers.map(u => {
          const empLeads = leads.filter(l => l.ownerId === u.id);
          const empDeals = deals.filter(d => d.ownerId === u.id);
          const workload = ownerStats.find(row => row.id === u.id);
          const totalDealVal = workload?.value ?? empDeals.reduce((sum, d) => sum + d.value, 0);

          return (
            <div 
              key={u.id}
              className="bg-[var(--surface)] border border-[var(--border)] p-5 rounded-xl space-y-4 hover:border-[var(--primary)] transition-[transform,opacity] shadow-2xs flex flex-col justify-between"
            >
              <div className="space-y-3">
                
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      aria-label={`${u.name} initials avatar`}
                      title={u.name}
                      className="w-10 h-10 rounded-full ring-2 ring-[var(--border)] flex items-center justify-center text-xs font-bold text-[var(--primary)]"
                      style={{ backgroundColor: getAvatarColor(u) }}
                    >
                      {getInitials(u.name)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-bold text-sm text-[var(--ink)]">{u.name}</h3>
                        {u.active === false && <span className="rounded-full bg-[var(--canvas)] px-2 py-0.5 text-[9px] font-semibold text-[var(--ink-muted)]">Inactive</span>}
                      </div>
                      <div className="text-[11px] text-[var(--ink-muted)] font-mono">{u.email}</div>
                    </div>
                  </div>

                  {currentUser.role === 'Admin' && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(u)} aria-label={`Edit ${u.name}`}
                        className="text-[var(--ink-muted)] hover:text-[var(--ink)] p-1.5 rounded-lg hover:bg-[var(--canvas)]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between text-xs pt-1 border-t border-[var(--border)]">
                  <span className="text-[var(--ink-muted)] font-medium">Role:</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold border bg-[var(--canvas)] text-[var(--ink)] border-[var(--border)]">
                    {u.role}
                  </span>
                </div>

              </div>

              {/* Workload Stats */}
              <div className="bg-[var(--canvas)] p-3.5 rounded-xl border border-[var(--border)] space-y-2 text-xs font-mono">
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Assigned Leads:</span>
                  <span className="font-bold text-[var(--ink)]">{workload?.leads ?? empLeads.length}</span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Active Deals:</span>
                  <span className="font-bold text-[var(--ink)]">{workload?.deals ?? empDeals.length}</span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)] border-t border-[var(--border)] pt-2">
                  <span>Pipeline Value:</span>
                  <span className="font-extrabold text-[var(--success)]">{formatCurrency(totalDealVal)}</span>
                </div>
                {Number(u.monthlyTarget) > 0 && (
                  <div className="flex items-center justify-between text-[var(--ink-muted)]">
                    <span>Monthly Target:</span>
                    <span className="font-bold text-[var(--primary)]">{formatCurrency(u.monthlyTarget)}</span>
                  </div>
                )}
              </div>

            </div>
          );
        })}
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
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1" htmlFor="member-password">Password (optional)</label>
                <input id="member-password" type="password" autoComplete="new-password" minLength={6} maxLength={128} value={formData.password || ''} onChange={e => setFormData({ ...formData, password: e.target.value })} className="w-full rounded-xl border p-2.5" />
                <p className="mt-1 text-[var(--ink-muted)]">Admins can add accounts now. Password login will be available when the login page is added.</p>
              </div>

              <div>
                <label className="block text-[var(--ink-muted)] font-semibold mb-1">Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full bg-[var(--canvas)] border border-[var(--border)] rounded-xl p-2.5 text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] cursor-pointer"
                >
                  <option value="Sales Rep">Sales Rep</option>
                  <option value="Manager">Manager</option>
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

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-[var(--canvas)] hover:bg-[var(--border-subtle)] text-[var(--ink-muted)] rounded-full font-semibold border border-[var(--border)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white rounded-full font-bold shadow-2xs"
                >
                  Save Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
