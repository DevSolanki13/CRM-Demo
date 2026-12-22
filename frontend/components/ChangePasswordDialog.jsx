import { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';
import { toast } from 'sonner';
import { changePassword } from '../api/crmClient.js';
import { PASSWORD_MIN_LENGTH, PASSWORD_POLICY_MESSAGE, isValidPassword } from '../../shared/passwordPolicy.js';
import { PasswordChecklist } from './PasswordChecklist.jsx';

export function ChangePasswordDialog({ isOpen, onClose }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirm('');
    setShowPasswords(false);
    setError('');
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  async function submit(event) {
    event.preventDefault();
    if (!isValidPassword(newPassword)) {
      setError(PASSWORD_POLICY_MESSAGE);
      return;
    }
    if (newPassword !== confirm) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await changePassword(currentPassword, newPassword);
      toast.success('Password updated. Other active sessions were signed out.');
      onClose();
    } catch (err) {
      setError(err.message || 'Could not update password.');
    } finally {
      setBusy(false);
    }
  }

  const inputType = showPasswords ? 'text' : 'password';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={submit}
        className="crm-modal-enter w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4 shadow-lg"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="change-password-title" className="font-display text-lg font-bold text-[var(--ink)] flex items-center gap-2">
              <Lock size={16} className="text-[var(--primary)]" aria-hidden="true" />
              Change password
            </h2>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              Meet all requirements below. Other active sessions will be signed out.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close change password dialog"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <label className="block text-xs font-semibold text-[var(--ink)]">
          Current password
          <input
            type={inputType}
            autoComplete="current-password"
            required
            maxLength={128}
            value={currentPassword}
            onChange={(event) => setCurrentPassword(event.target.value)}
            className="mt-1 w-full min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
          />
        </label>

        <label className="block text-xs font-semibold text-[var(--ink)]">
          New password
          <input
            type={inputType}
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            maxLength={128}
            value={newPassword}
            onChange={(event) => setNewPassword(event.target.value)}
            className="mt-1 w-full min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
          />
          <PasswordChecklist password={newPassword} />
        </label>

        <label className="block text-xs font-semibold text-[var(--ink)]">
          Confirm new password
          <input
            type={inputType}
            autoComplete="new-password"
            required
            minLength={PASSWORD_MIN_LENGTH}
            maxLength={128}
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            className="mt-1 w-full min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
          />
        </label>

        <button
          type="button"
          onClick={() => setShowPasswords((v) => !v)}
          className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
        >
          {showPasswords ? <EyeOff size={13} aria-hidden="true" /> : <Eye size={13} aria-hidden="true" />}
          {showPasswords ? 'Hide passwords' : 'Show passwords'}
        </button>

        {error && (
          <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger)]">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] rounded-lg border border-[var(--border)] px-3.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="min-h-[36px] rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
          >
            {busy ? 'Saving…' : 'Update password'}
          </button>
        </div>
      </form>
    </div>
  );
}
