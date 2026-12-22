import { useEffect, useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Lock, Moon, Sun } from 'lucide-react';
import { BrandLogo } from './BrandLogo.jsx';
import { PasswordChecklist } from './PasswordChecklist.jsx';
import { PASSWORD_MIN_LENGTH, PASSWORD_POLICY_MESSAGE, isValidPassword } from '../../shared/passwordPolicy.js';
import { toggleThemeWithTransition } from '../utils/themeTransition.js';

const ACCESS_TIERS = [
  ['Admin', 'Full workspace configuration, team targets, and audit logs'],
  ['Coordinator', 'Team Pulse conversion, rep pacing, and stage approvals'],
  ['Sales Rep', 'Personal My Desk follow-ups, deals, and rebuy cycles'],
];

function getInitialTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = localStorage.getItem('crm.theme');
    if (stored === 'dark' || stored === 'light') return stored;
  } catch {
    // Ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function LoginView({ onLogin, onRequestReset, onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mode, setMode] = useState('login');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.dataset.theme = 'dark';
    } else {
      delete document.documentElement.dataset.theme;
    }
  }, [theme]);

  const toggleTheme = (event) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleThemeWithTransition(event, next, (nextTheme) => {
      setTheme(nextTheme);
      try {
        localStorage.setItem('crm.theme', nextTheme);
      } catch {
        // Ignore storage errors
      }
    });
  };

  async function submit(event) {
    event.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (mode === 'forgot') {
        const result = await onRequestReset?.(trimmedEmail);
        setNotice(result?.message || 'If an active account matches that email, a reset link has been prepared.');
      } else {
        if (!password) return;
        await onLogin(trimmedEmail, password);
      }
    } catch (err) {
      if (mode === 'login') setPassword('');
      setError(err.message || (mode === 'forgot' ? 'Could not request a reset link.' : 'Unable to sign in. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main
      style={{ viewTransitionName: 'app-screen' }}
      className="crm-screen-enter h-full overflow-y-auto flex justify-center bg-[var(--canvas)] p-6"
    >
      <div className="my-auto w-full max-w-4xl space-y-4">
        <div className="flex items-center justify-between gap-4">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] transition-[color,transform] duration-[140ms] ease-[var(--ease-out)] cursor-pointer"
            >
              <ArrowLeft size={14} aria-hidden="true" />
              Back to home
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] transition-[color,transform] duration-[140ms] ease-[var(--ease-out)] cursor-pointer"
          >
            {theme === 'dark' ? <Sun size={16} aria-hidden="true" /> : <Moon size={16} aria-hidden="true" />}
          </button>
        </div>

        <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] lg:grid-cols-12">
          {/* Left Context Panel */}
          <div className="flex flex-col justify-between bg-[var(--primary-900)] p-8 text-white lg:col-span-5">
            <div>
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-white shrink-0">
                  <BrandLogo size={22} />
                </span>
                <span className="font-display text-lg font-bold tracking-[-0.02em]">ClientDesk</span>
              </div>
              <p className="mt-6 font-display text-xl font-semibold leading-snug text-white">
                Role-scoped access for your sales organization.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-[var(--primary-200)]">
                Sign in with the credentials issued by your administrator to load your workspace view.
              </p>
            </div>

            <div className="mt-8 space-y-3 border-t border-white/15 pt-6">
              {ACCESS_TIERS.map(([role, summary]) => (
                <div key={role} className="text-xs">
                  <div className="font-semibold text-white">{role}</div>
                  <div className="text-[var(--primary-200)]">{summary}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Form Panel */}
          <form onSubmit={submit} className="p-8 sm:p-10 space-y-5 lg:col-span-7 flex flex-col justify-center">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-[-0.02em] text-[var(--ink)]">
                {mode === 'forgot' ? 'Reset your password' : 'Sign in to ClientDesk'}
              </h1>
              <p className="mt-1.5 text-xs text-[var(--ink-muted)]">
                {mode === 'forgot'
                  ? 'Enter your work email to request a one-time reset link.'
                  : 'Enter your work email and password to continue.'}
              </p>
            </div>

            <label className="block text-xs font-semibold text-[var(--ink)]">
              Email
              <input
                autoComplete="username"
                type="email"
                required
                placeholder="name@company.com"
                value={email}
                onChange={event => setEmail(event.target.value)}
                className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
              />
            </label>

            {mode === 'login' && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-[var(--ink)]">
                    Password
                  </label>
                  {onRequestReset && (
                    <button
                      type="button"
                      onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}
                      className="text-[11px] font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative mt-1.5">
                  <input
                    id="login-password"
                    autoComplete="current-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    maxLength={128}
                    placeholder="Enter your password"
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-3.5 pr-11 py-2.5 text-sm text-[var(--ink)] focus:outline-none focus:border-[var(--primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(value => !value)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </div>
              </div>
            )}

            {error && (
              <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
                {error}
              </p>
            )}

            {notice && (
              <p role="status" className="rounded-lg border border-[var(--border)] bg-[var(--primary-subtle)] px-3.5 py-2.5 text-xs font-medium text-[var(--ink)]">
                {notice}
              </p>
            )}

            <button
              disabled={busy}
              className="w-full min-h-[44px] rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 transition-[color,background-color,transform] duration-[140ms] ease-[var(--ease-out)] cursor-pointer"
            >
              {busy
                ? (mode === 'forgot' ? 'Sending request…' : 'Signing in…')
                : (mode === 'forgot' ? 'Request reset link' : 'Sign in')}
            </button>

            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => { setMode('login'); setError(''); setNotice(''); }}
                className="text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
              >
                Back to sign in
              </button>
            ) : (
              <p className="flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] pt-1">
                <Lock size={12} aria-hidden="true" />
                Protected by session cookies.
              </p>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}

export function AcceptInvitationView({ onAccept }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!isValidPassword(password)) { setError(PASSWORD_POLICY_MESSAGE); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setError('');
    setBusy(true);
    try { await onAccept(password); }
    catch (err) { setError(err.message || 'Could not set your password. Ask for a new link.'); }
    finally { setBusy(false); }
  }

  return (
    <main
      style={{ viewTransitionName: 'app-screen' }}
      className="crm-screen-enter h-full overflow-y-auto flex justify-center bg-[var(--canvas)] p-6"
    >
      <form onSubmit={submit} className="my-auto w-full max-w-sm rounded-xl border border-[var(--border)] bg-[var(--surface)] p-8 space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--ink)]">Set your password</h1>
          <p className="mt-2 text-xs text-[var(--ink-muted)]">Use this one-time link to activate or recover your account.</p>
        </div>
        <label className="block text-xs font-semibold text-[var(--ink)]">New password
          <input autoComplete="new-password" type="password" required minLength={PASSWORD_MIN_LENGTH} maxLength={128} value={password} onChange={event => setPassword(event.target.value)} className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2.5 text-sm text-[var(--ink)]" />
          <PasswordChecklist password={password} />
        </label>
        <label className="block text-xs font-semibold text-[var(--ink)]">Confirm password
          <input autoComplete="new-password" type="password" required minLength={PASSWORD_MIN_LENGTH} maxLength={128} value={confirm} onChange={event => setConfirm(event.target.value)} className="mt-1.5 w-full min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3 py-2.5 text-sm text-[var(--ink)]" />
        </label>
        {error && <p role="alert" className="text-xs font-medium text-[var(--danger)]">{error}</p>}
        <button disabled={busy} className="w-full min-h-[44px] rounded-lg bg-[var(--primary)] hover:bg-[var(--primary-hover)] p-3 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Saving…' : 'Set password'}</button>
      </form>
    </main>
  );
}
