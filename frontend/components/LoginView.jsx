import { useEffect, useState } from 'react';
import { Eye, EyeOff, Moon, Sun } from 'lucide-react';
import { BrandLogo } from './BrandLogo.jsx';
import { PasswordChecklist } from './PasswordChecklist.jsx';
import loginDay from '../assets/login-day.webp';
import loginNight from '../assets/login-night.webp';
import { PASSWORD_MIN_LENGTH, PASSWORD_POLICY_MESSAGE, isValidPassword } from '../../shared/passwordPolicy.js';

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

const SURFACE_TRANSITION =
  'transition-[background-color,border-color,color] duration-[900ms] ease-in-out motion-reduce:transition-none';

function BrandMark({ isDark, onClick, className = '', overlay = false }) {
  const iconTone = overlay
    ? isDark
      ? 'bg-[#F6F4EE] border-white/20 text-[#111417]'
      : 'bg-[#111417] border-black/10 text-white'
    : isDark
      ? 'bg-[#F6F4EE] border-white/20 text-[#111417]'
      : 'bg-[#111417] border-black/10 text-white';

  const textTone = overlay
    ? isDark
      ? 'text-[#F6F4EE]'
      : 'text-[#111417]'
    : 'text-[var(--ink)]';

  const content = (
    <>
      <span
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full border shrink-0 ${iconTone} ${SURFACE_TRANSITION}`}
      >
        <BrandLogo size={17} />
      </span>
      <span className={`font-display text-[16px] font-bold tracking-[-0.02em] ${textTone} ${SURFACE_TRANSITION}`}>
        ClientDesk
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="ClientDesk — back to home"
        className={`inline-flex items-center gap-2.5 rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--primary-light)] ${className}`}
      >
        {content}
      </button>
    );
  }

  return <div className={`inline-flex items-center gap-2.5 ${className}`}>{content}</div>;
}

function DeskScenePanel({ isDark, onBack }) {
  return (
    <div className="login-scene-enter hidden lg:block absolute inset-0 w-full overflow-hidden bg-[#131C22]">
      {/* Pure full-viewport 16:9 stacked day/night pair — zero CSS overlays, zero blur, zero blank gap */}
      <div className="login-scene">
        <img
          src={loginDay}
          alt="Person working at a desk beside a sunlit window"
          loading="eager"
          decoding="async"
          style={{ objectPosition: 'left center' }}
        />
        <img
          src={loginNight}
          alt=""
          aria-hidden="true"
          loading="eager"
          decoding="async"
          className="login-scene-night"
          style={{ objectPosition: 'left center' }}
        />
      </div>

      {/* Top-left brand mark anchored cleanly over the desk scene */}
      <div className="relative z-10 p-7 xl:p-8">
        <BrandMark isDark={isDark} onClick={onBack} overlay />
      </div>
    </div>
  );
}

function ThemeToggleButton({ isDark, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode (turn lamp off)' : 'Dark mode (turn lamp on)'}
      className={`relative inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)] ${SURFACE_TRANSITION}`}
    >
      <Sun
        size={15}
        aria-hidden="true"
        className={`absolute transition-[opacity,transform] duration-[520ms] ease-in-out motion-reduce:transition-none ${isDark ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'}`}
      />
      <Moon
        size={15}
        aria-hidden="true"
        className={`absolute transition-[opacity,transform] duration-[520ms] ease-in-out motion-reduce:transition-none ${isDark ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'}`}
      />
    </button>
  );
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

  const isDark = theme === 'dark';

  useEffect(() => {
    if (isDark) {
      document.documentElement.dataset.theme = 'dark';
    } else {
      delete document.documentElement.dataset.theme;
    }
  }, [isDark]);

  const toggleTheme = () => {
    const next = isDark ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('crm.theme', next);
    } catch {
      // Ignore storage errors
    }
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
        setNotice(result?.message || 'If an active account matches that email, contact your workspace Admin to reset your password.');
      } else {
        if (!password) return;
        await onLogin(trimmedEmail, password);
      }
    } catch (err) {
      if (mode === 'login') setPassword('');
      setError(err.message || (mode === 'forgot' ? 'Could not submit request.' : 'Unable to sign in. Try again.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="relative flex min-h-[100svh] w-full overflow-hidden bg-[var(--canvas)] text-[var(--ink)]">
      {/* Left desk photo running underneath the rounded edge of the login sheet */}
      <DeskScenePanel isDark={isDark} onBack={onBack} />

      {/* Overlapping right login sheet — rounded left corners only, no nested card box */}
      <section
        className={`login-sheet login-sheet-enter relative z-10 ml-auto flex min-h-[100svh] w-full lg:w-[46%] xl:w-[44%] flex-col overflow-hidden bg-[var(--surface)] lg:rounded-l-[28px] lg:border-l border-[var(--border)] px-6 py-6 sm:px-10 lg:px-12 xl:px-16 ${SURFACE_TRANSITION}`}
      >
        <div aria-hidden="true" className="login-sheet-dots pointer-events-none absolute inset-0" />
        <header className="relative z-10 flex items-center justify-between">
          <div className="lg:hidden">
            <BrandMark isDark={isDark} onClick={onBack} />
          </div>
          <span className="hidden lg:block" />
          <ThemeToggleButton isDark={isDark} onToggle={toggleTheme} />
        </header>

        <div className="relative z-10 flex flex-1 items-center justify-center py-10">
          <form onSubmit={submit} className="w-full max-w-[360px] space-y-6">
            <div>
              <h1 className={`font-display text-[26px] font-bold tracking-[-0.025em] leading-tight text-[var(--ink)] ${SURFACE_TRANSITION}`}>
                {mode === 'forgot' ? 'Password help' : 'Sign in to ClientDesk'}
              </h1>
              <p className={`mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink-muted)] ${SURFACE_TRANSITION}`}>
                {mode === 'forgot'
                  ? 'Enter your work email and contact your Admin to reset access.'
                  : 'Pipeline, follow-ups, and renewals for your team.'}
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label htmlFor="login-email" className={`block text-[12px] font-semibold text-[var(--ink)] ${SURFACE_TRANSITION}`}>
                  Work email
                </label>
                <input
                  id="login-email"
                  autoComplete="username"
                  type="email"
                  required
                  placeholder="you@company.com"
                  value={email}
                  onChange={event => setEmail(event.target.value)}
                  className={`mt-1.5 w-full h-[42px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 ${SURFACE_TRANSITION}`}
                />
              </div>

              {mode === 'login' && (
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="login-password" className={`block text-[12px] font-semibold text-[var(--ink)] ${SURFACE_TRANSITION}`}>
                      Password
                    </label>
                    {onRequestReset && (
                      <button
                        type="button"
                        onClick={() => { setMode('forgot'); setError(''); setNotice(''); }}
                        className={`text-[12px] font-medium text-[var(--ink-muted)] hover:text-[var(--primary-ink,var(--primary))] cursor-pointer ${SURFACE_TRANSITION}`}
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
                      placeholder="••••••••"
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      className={`w-full h-[42px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] pl-3.5 pr-11 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]/60 focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 ${SURFACE_TRANSITION}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(v => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className={`absolute right-1 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer ${SURFACE_TRANSITION}`}
                    >
                      {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                    </button>
                  </div>
                </div>
              )}
            </div>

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

            <div className="space-y-3 pt-1">
              <button
                disabled={busy}
                className={`w-full h-[42px] rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] px-5 text-sm font-semibold text-white disabled:opacity-60 active:scale-[0.985] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary-light)] ${SURFACE_TRANSITION}`}
              >
                {busy
                  ? (mode === 'forgot' ? 'Submitting…' : 'Signing in…')
                  : (mode === 'forgot' ? 'Send request' : 'Sign in')}
              </button>

              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(''); setNotice(''); }}
                  className={`w-full py-1 text-center text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer ${SURFACE_TRANSITION}`}
                >
                  Back to sign in
                </button>
              )}
            </div>
          </form>
        </div>

        <footer className="relative z-10 text-center lg:text-left">
          <p className={`text-[12px] text-[var(--ink-muted)] ${SURFACE_TRANSITION}`}>
            Need access or a reset? Contact your workspace Admin.
          </p>
        </footer>
      </section>
    </main>
  );
}

export function AcceptInvitationView({ onAccept }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(getInitialTheme);

  const isDark = theme === 'dark';

  useEffect(() => {
    if (isDark) {
      document.documentElement.dataset.theme = 'dark';
    } else {
      delete document.documentElement.dataset.theme;
    }
  }, [isDark]);

  const toggleTheme = () => {
    const next = isDark ? 'light' : 'dark';
    setTheme(next);
    try {
      localStorage.setItem('crm.theme', next);
    } catch {
      // Ignore storage errors
    }
  };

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
    <main className="relative flex min-h-[100svh] w-full overflow-hidden bg-[var(--canvas)] text-[var(--ink)]">
      <DeskScenePanel isDark={isDark} />

      <section
        className={`login-sheet login-sheet-enter relative z-10 ml-auto flex min-h-[100svh] w-full lg:w-[46%] xl:w-[44%] flex-col overflow-hidden bg-[var(--surface)] lg:rounded-l-[28px] lg:border-l border-[var(--border)] px-6 py-6 sm:px-10 lg:px-12 xl:px-16 ${SURFACE_TRANSITION}`}
      >
        <div aria-hidden="true" className="login-sheet-dots pointer-events-none absolute inset-0" />
        <header className="relative z-10 flex items-center justify-between">
          <div className="lg:hidden">
            <BrandMark isDark={isDark} />
          </div>
          <span className="hidden lg:block" />
          <ThemeToggleButton isDark={isDark} onToggle={toggleTheme} />
        </header>

        <div className="relative z-10 flex flex-1 items-center justify-center py-10">
          <form onSubmit={submit} className="w-full max-w-[360px] space-y-6">
            <div>
              <h1 className={`font-display text-[26px] font-bold tracking-[-0.025em] leading-tight text-[var(--ink)] ${SURFACE_TRANSITION}`}>
                Set your password
              </h1>
              <p className={`mt-1.5 text-[13.5px] leading-relaxed text-[var(--ink-muted)] ${SURFACE_TRANSITION}`}>
                Use this one-time link to activate or recover your account.
              </p>
            </div>

            <div className="space-y-4">
              <label className="block text-[12px] font-semibold text-[var(--ink)]">
                New password
                <input
                  autoComplete="new-password"
                  type="password"
                  required
                  minLength={PASSWORD_MIN_LENGTH}
                  maxLength={128}
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  className={`mt-1.5 w-full h-[42px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3.5 text-sm font-normal text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 ${SURFACE_TRANSITION}`}
                />
                <PasswordChecklist password={password} />
              </label>

              <label className="block text-[12px] font-semibold text-[var(--ink)]">
                Confirm password
                <input
                  autoComplete="new-password"
                  type="password"
                  required
                  minLength={PASSWORD_MIN_LENGTH}
                  maxLength={128}
                  value={confirm}
                  onChange={event => setConfirm(event.target.value)}
                  className={`mt-1.5 w-full h-[42px] rounded-lg border border-[var(--border)] bg-[var(--canvas)] px-3.5 text-sm font-normal text-[var(--ink)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/15 ${SURFACE_TRANSITION}`}
                />
              </label>
            </div>

            {error && (
              <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger)]">
                {error}
              </p>
            )}

            <button
              disabled={busy}
              className={`w-full h-[42px] rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] px-5 text-sm font-semibold text-white disabled:opacity-60 active:scale-[0.985] cursor-pointer ${SURFACE_TRANSITION}`}
            >
              {busy ? 'Saving…' : 'Set password'}
            </button>
          </form>
        </div>

        <footer className="relative z-10 text-center lg:text-left">
          <p className={`text-[12px] text-[var(--ink-muted)] ${SURFACE_TRANSITION}`}>
            Need a new link? Contact your workspace Admin.
          </p>
        </footer>
      </section>
    </main>
  );
}
