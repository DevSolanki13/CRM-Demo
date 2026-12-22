import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  KeyRound,
  LogOut,
  Plug,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Users2,
} from 'lucide-react';
import { toast } from 'sonner';
import { AvatarCropModal } from './AvatarCropModal.jsx';
import { formatCurrency } from '../utils/crmHelpers.js';
import { canManageTeam } from '../../shared/accessPolicy.js';

const MAX_SOURCE_BYTES = 5 * 1024 * 1024;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      reject(new Error('Please choose a PNG, JPG, or WebP image.'));
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      reject(new Error('Image must be 5 MB or smaller.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

const COMMON_TIME_ZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'Europe/Berlin',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Australia/Sydney',
];

function displayRole(role) {
  return role === 'Manager' ? 'Coordinator' : role || 'Sales Rep';
}

export function ProfileView({
  currentUser,
  state,
  pendingTasksCount = 0,
  renewalsDueCount = 0,
  onSaveProfile,
  onOpenChangePassword,
  onNavigateTab,
  onLogout,
}) {
  const [name, setName] = useState(currentUser?.name || '');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatarUrl || '');
  const [timeZone, setTimeZone] = useState(currentUser?.timeZone || 'UTC');
  const [saving, setSaving] = useState(false);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [error, setError] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);
  const [pendingCropSrc, setPendingCropSrc] = useState(null);
  const fileInputRef = useRef(null);

  const initials = (name.trim() || currentUser?.name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase() || '?';

  const handlePhotoSelected = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setProcessingPhoto(true);
    setError('');
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      setPendingCropSrc(rawDataUrl);
    } catch (err) {
      setError(err.message || 'Could not process the selected photo.');
    } finally {
      setProcessingPhoto(false);
    }
  };

  const isAdmin = currentUser?.role === 'Admin';
  const isManagerView = canManageTeam(currentUser);
  const roleLabel = displayRole(currentUser?.role);
  const currency = state?.branding?.currency || 'INR';

  const timeZoneOptions = useMemo(() => {
    const current = currentUser?.timeZone || 'UTC';
    return COMMON_TIME_ZONES.includes(current) ? COMMON_TIME_ZONES : [current, ...COMMON_TIME_ZONES];
  }, [currentUser?.timeZone]);

  const isDirty =
    name.trim() !== (currentUser?.name || '').trim() ||
    avatarUrl.trim() !== (currentUser?.avatarUrl || '').trim() ||
    timeZone !== (currentUser?.timeZone || 'UTC');

  const snapshot = useMemo(() => {
    const leads = state?.leads || [];
    const deals = state?.deals || [];
    const tasks = state?.tasks || [];
    const myLeads = leads.filter(l => !l.archivedAt && l.ownerId === currentUser?.id).length;
    const myDeals = deals.filter(d => d.status === 'Active' && d.ownerId === currentUser?.id).length;
    const myOverdue = tasks.filter(t => t.ownerId === currentUser?.id && t.status === 'overdue').length;
    const myWonValue = deals
      .filter(d => d.status === 'Won' && d.ownerId === currentUser?.id)
      .reduce((sum, d) => sum + Number(d.value || 0), 0);
    const pendingApprovals = tasks.filter(t => (t.type === 'Approval' || t.stageGateCheckId) && t.status !== 'completed').length;
    const teamOverdue = tasks.filter(t => t.status === 'overdue').length;
    return { myLeads, myDeals, myOverdue, myWonValue, pendingApprovals, teamOverdue };
  }, [state, currentUser?.id]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!isDirty || saving) return;
    const trimmedName = name.trim();
    const trimmedAvatar = avatarUrl.trim();
    if (!trimmedName) {
      setError('Full name is required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSaveProfile({
        name: trimmedName,
        avatarUrl: trimmedAvatar || null,
        timeZone,
      });
      toast.success('Profile updated');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 py-5 sm:px-6 sm:py-6 space-y-5">
      {/* Compact inline header matching workspace views */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--border)] pb-3.5">
        <div>
          <h1 className="font-display text-xl font-bold tracking-[-0.02em] text-[var(--ink)]">Profile</h1>
          <p className="mt-0.5 text-xs text-[var(--ink-muted)]">Manage your identity, time zone, and password.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success-text)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" aria-hidden="true" />
          Active account
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Main Column: Identity + Security */}
        <div className="lg:col-span-7 space-y-5">
          <form onSubmit={handleSubmit} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-5">
            <div className="flex flex-wrap items-center gap-5">
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={processingPhoto}
                  aria-label="Upload profile photo"
                  className="group relative h-20 w-20 overflow-hidden rounded-full border border-[var(--primary-border)] bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))] ring-2 ring-[var(--border)] hover:ring-[var(--primary)] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                >
                  {avatarUrl && !photoFailed ? (
                    <img
                      src={avatarUrl}
                      alt={name.trim() || currentUser?.name || roleLabel}
                      onError={() => setPhotoFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center font-display text-2xl font-bold tracking-tight" aria-hidden="true">
                      {initials}
                    </span>
                  )}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100"
                  >
                    <Camera size={18} />
                  </span>
                </button>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-0.5 -right-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-[var(--surface)] bg-[var(--primary)] text-white"
                >
                  <Camera size={13} />
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handlePhotoSelected}
                  className="hidden"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <div className="min-w-0">
                  <div className="truncate text-base font-bold text-[var(--ink)]">{currentUser?.name || roleLabel}</div>
                  <div className="truncate text-xs text-[var(--ink-muted)]">{currentUser?.email}</div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[var(--primary-subtle)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--primary-ink,var(--primary))]">
                    {roleLabel}
                  </span>
                  <button
                    type="button"
                    disabled={processingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer disabled:opacity-50"
                  >
                    <Camera size={13} aria-hidden="true" />
                    {processingPhoto ? 'Processing…' : avatarUrl ? 'Change photo' : 'Upload photo'}
                  </button>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => { setAvatarUrl(''); setPhotoFailed(false); }}
                      className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-bg)] cursor-pointer"
                    >
                      <Trash2 size={12} aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>
                <p className="text-[10px] text-[var(--ink-muted)]">PNG, JPG, or WebP up to 5 MB. Automatically cropped to a square.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-[var(--border-subtle)] pt-4">
              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[var(--ink)]">Full name</span>
                <input
                  type="text"
                  maxLength={120}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full min-h-9 rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-xs text-[var(--ink)] focus:border-[var(--primary)] focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 sm:col-span-2">
                <span className="text-xs font-semibold text-[var(--ink)]">Work email</span>
                <input
                  type="email"
                  value={currentUser?.email || ''}
                  readOnly
                  disabled
                  className="w-full min-h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink-muted)] cursor-not-allowed"
                />
                <span className="block text-[10px] text-[var(--ink-muted)]">Managed by your workspace Admin.</span>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--ink)]">Time zone</span>
                <select
                  value={timeZone}
                  onChange={e => setTimeZone(e.target.value)}
                  className="w-full min-h-9 rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-2.5 py-2 text-xs text-[var(--ink)] focus:border-[var(--primary)] focus:outline-none"
                >
                  {timeZoneOptions.map(tz => <option key={tz} value={tz}>{tz}</option>)}
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-semibold text-[var(--ink)]">Role</span>
                <input
                  type="text"
                  value={roleLabel}
                  readOnly
                  disabled
                  className="w-full min-h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--ink-muted)] cursor-not-allowed"
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs text-[var(--danger-text)]">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3.5">
              {isDirty && (
                <button
                  type="button"
                  onClick={() => {
                    setName(currentUser?.name || '');
                    setAvatarUrl(currentUser?.avatarUrl || '');
                    setTimeZone(currentUser?.timeZone || 'UTC');
                    setError('');
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                >
                  Reset
                </button>
              )}
              <button
                type="submit"
                disabled={!isDirty || saving}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--primary)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Save size={14} aria-hidden="true" />
                {saving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </form>

          {/* Security */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]">
                  <ShieldCheck size={16} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-[var(--ink)]">Security &amp; password</h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    Updating your password immediately signs out all other active devices.
                  </p>
                </div>
              </div>
              {onOpenChangePassword && (
                <button
                  type="button"
                  onClick={onOpenChangePassword}
                  className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:border-[var(--primary)] hover:text-[var(--primary)] cursor-pointer"
                >
                  <KeyRound size={14} aria-hidden="true" />
                  Change password
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Side Column: My Work Snapshot + Shortcuts */}
        <div className="lg:col-span-5 space-y-5">
          {/* Role-aware My Work Snapshot */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
            <h2 className="text-sm font-bold text-[var(--ink)]">
              {isManagerView ? 'Workspace snapshot' : 'My work snapshot'}
            </h2>
            <div className="grid grid-cols-2 gap-2.5">
              {isManagerView ? (
                <>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] p-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">Pending approvals</div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-[var(--ink)]">{snapshot.pendingApprovals}</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] p-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">Overdue tasks</div>
                    <div className={`mt-1 text-lg font-bold tabular-nums ${snapshot.teamOverdue > 0 ? 'text-[var(--danger-text)]' : 'text-[var(--ink)]'}`}>
                      {snapshot.teamOverdue}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] p-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">Renewals due</div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-[var(--ink)]">{renewalsDueCount}</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] p-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">My open tasks</div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-[var(--ink)]">{pendingTasksCount}</div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] p-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">Assigned leads</div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-[var(--ink)]">{snapshot.myLeads}</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] p-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">Open deals</div>
                    <div className="mt-1 text-lg font-bold tabular-nums text-[var(--ink)]">{snapshot.myDeals}</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] p-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">Overdue tasks</div>
                    <div className={`mt-1 text-lg font-bold tabular-nums ${snapshot.myOverdue > 0 ? 'text-[var(--danger-text)]' : 'text-[var(--ink)]'}`}>
                      {snapshot.myOverdue}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--canvas)] p-3">
                    <div className="text-[11px] text-[var(--ink-muted)]">Monthly target</div>
                    <div className="mt-1 text-sm font-bold tabular-nums text-[var(--ink)]">
                      {Number(currentUser?.monthlyTarget) > 0
                        ? formatCurrency(currentUser.monthlyTarget, currency)
                        : 'Not set'}
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Shortcuts & Session */}
          <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border-subtle)] overflow-hidden">
            <button
              type="button"
              onClick={() => onNavigateTab?.('connections')}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2.5">
                <Plug size={15} className="text-[var(--ink-muted)]" aria-hidden="true" />
                Your connections
              </span>
              <ArrowRight size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
            </button>
            {isManagerView && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('employees')}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Users2 size={15} className="text-[var(--ink-muted)]" aria-hidden="true" />
                  Team &amp; workload
                </span>
                <ArrowRight size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
              </button>
            )}
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigateTab?.('settings')}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Settings size={15} className="text-[var(--ink-muted)]" aria-hidden="true" />
                  Workspace settings
                </span>
                <ArrowRight size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={(e) => onLogout(e.currentTarget.getBoundingClientRect())}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-[var(--danger-text)] hover:bg-[var(--danger-bg)] cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <LogOut size={15} aria-hidden="true" />
                  Sign out
                </span>
              </button>
            )}
          </section>
        </div>
      </div>

      {pendingCropSrc && (
        <AvatarCropModal
          imageSrc={pendingCropSrc}
          onCancel={() => setPendingCropSrc(null)}
          onConfirm={(croppedDataUrl) => {
            setAvatarUrl(croppedDataUrl);
            setPhotoFailed(false);
            setPendingCropSrc(null);
          }}
        />
      )}
    </div>
  );
}

export default ProfileView;
