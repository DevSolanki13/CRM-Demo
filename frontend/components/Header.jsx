import { Skeleton, SkeletonAvatar, SkeletonStatus } from './skeletons/primitives.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Bell, Briefcase, Menu, Moon, Plus, Search, Sun, UserCheck, UserPlus, X } from 'lucide-react';
import { useRecordsPage } from '../hooks/useRecordsPage.js';
import { fetchNotifications, markNotificationRead } from '../api/crmClient.js';
import { toggleThemeWithTransition } from '../utils/themeTransition.js';

const pageTitles = { dashboard: 'Dashboard', leads: 'Leads', pipeline: 'Pipeline', contacts: 'Contacts', companies: 'Companies',
  tasks: 'Tasks & follow-ups', employees: 'Team & workload', reports: 'Reports', connections: 'Your connections', settings: 'Settings', profile: 'Profile' };

function HeaderSearch({ onSelectResult }) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const searchRef = useRef(null);
  const q = query.trim();
  const enabled = open && q.length >= 2;
  const leads = useRecordsPage('leads', { q, limit: 4 }, 0, enabled);
  const deals = useRecordsPage('deals', { q, limit: 4 }, 0, enabled);
  const loading = leads.loading || deals.loading;
  const error = leads.error || deals.error;
  const results = [...deals.items.map(item => ({ item, type: 'deal' })), ...leads.items.map(item => ({ item, type: 'lead' }))];
  useEffect(() => {
    if (!open) return;
    const close = event => { if (!searchRef.current?.contains(event.target)) setOpen(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [open]);
  return <div className="crm-header-search" ref={searchRef} onKeyDown={event => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      searchRef.current?.querySelector('input')?.focus();
      setOpen(false);
    }
    if (event.key === 'ArrowDown' && event.target.tagName === 'INPUT') {
      event.preventDefault(); searchRef.current?.querySelector('.crm-search-results button')?.focus();
    }
  }}>
    <Search size={17} aria-hidden="true" />
    <input type="search" maxLength={256} value={query} onChange={event => { setQuery(event.target.value); setOpen(true); }}
      onFocus={() => setOpen(true)} placeholder="Search leads or deals…" aria-label="Search CRM"
      aria-expanded={open} aria-controls={open ? 'crm-search-results' : undefined} autoComplete="off" />
    <kbd>⌘ K</kbd>
    {open && <div id="crm-search-results" className="crm-search-results" role="region" aria-label="Search results">
      {!enabled ? <p>Type at least two characters to search leads and deals.</p>
        : loading ? <SkeletonStatus label="search results"><div className="p-3 space-y-3">{[1,2,3].map(i=><div key={i} className="flex gap-3 items-center"><SkeletonAvatar /><div className="space-y-2"><Skeleton className="h-3 w-40" /><Skeleton className="h-2 w-24" /></div></div>)}</div></SkeletonStatus>
        : error ? <div role="alert"><p>Could not load search results.</p><button type="button" onClick={() => { leads.retry(); deals.retry(); }}>Try again</button></div>
        : results.length ? <>{results.map(({ item, type }) => <button type="button" key={type + item.id} onClick={() => {
          onSelectResult(type, item); setOpen(false); setQuery('');
        }}><span><strong>{item.title}</strong><small>{type === 'deal' ? 'Deal' : 'Lead'} · {item.companyName || item.contactName || 'No company'}</small></span><ArrowUpRight size={16} aria-hidden="true" /></button>)}
          <p>Up to four matches per record type.</p></>
        : <p>No matching leads or deals. Try another name.</p>}
    </div>}
  </div>;
}

export const Header = ({
  activeTab = 'dashboard', leadSection = 'new', onSelectSearchResult, onOpenQuickAction, onNavigateNotification,
  isMobileMenuOpen = false, onToggleMobileMenu,
}) => {
  const headerRef = useRef(null);
  const [theme, setTheme] = useState(() => {
    try {
      return document.documentElement.dataset.theme === 'dark' || localStorage.getItem('crm.theme') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });

  const toggleTheme = (event) => {
    const next = theme === 'dark' ? 'light' : 'dark';
    toggleThemeWithTransition(event, next, (nextTheme) => {
      setTheme(nextTheme);
      if (nextTheme === 'dark') {
        document.documentElement.dataset.theme = 'dark';
      } else {
        delete document.documentElement.dataset.theme;
      }
      try {
        localStorage.setItem('crm.theme', nextTheme);
      } catch {
        // Ignore storage access errors
      }
    });
  };

  const closeAllMenus = () => {
    headerRef.current?.querySelectorAll('details[open]').forEach(node => node.removeAttribute('open'));
  };

  useEffect(() => {
    closeAllMenus();
  }, [activeTab, leadSection]);

  useEffect(() => {
    const onPointerDown = event => {
      headerRef.current?.querySelectorAll('details[open]').forEach(node => {
        if (!node.contains(event.target)) node.removeAttribute('open');
      });
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') closeAllMenus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  return <header ref={headerRef} className="crm-header" onKeyDown={event => {
    if (event.key === 'Escape') {
      const details = event.target.closest('details');
      details?.querySelector('summary')?.focus();
      details?.removeAttribute('open');
    }
  }}>
  <div className="crm-header-location">
    <button type="button" className="crm-mobile-menu dashboard-icon-button" onClick={onToggleMobileMenu}
      aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={isMobileMenuOpen}><Menu size={20} aria-hidden="true" /></button>
    <span className="crm-breadcrumb-parent">{activeTab === 'leads' ? 'Leads' : 'Workspace'} <span aria-hidden="true">/</span>{' '}</span>
    <span className="crm-breadcrumb-current">{activeTab === 'leads'
      ? leadSection === 'recurring' ? 'Recurring Leads' : 'New Leads'
      : pageTitles[activeTab] || 'Workspace'}</span>
  </div>
  <div className="crm-header-actions">
    <button
      type="button"
      onClick={toggleTheme}
      className="dashboard-icon-button"
      aria-label={theme === 'dark' ? 'Switch to light beige theme' : 'Switch to dark charcoal theme'}
      title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
    >
      {theme === 'dark' ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
    </button>
    <NotificationMenu onNavigate={onNavigateNotification} />
    <HeaderSearch onSelectResult={onSelectSearchResult} />
    {activeTab !== 'dashboard' && <details className="crm-account-menu">
      <summary className="dashboard-icon-button" aria-label="Quick add new record menu"><Plus size={16} aria-hidden="true" /></summary>
      <div className="crm-account-dropdown">
        {[[UserPlus, 'New lead', 'lead'], [Briefcase, 'New deal', 'deal'], [UserCheck, 'New contact', 'contact']].map(([Icon, label, type]) =>
          <button type="button" key={type} onClick={event => { event.currentTarget.closest('details').removeAttribute('open'); onOpenQuickAction(type); }}><Icon size={16} aria-hidden="true" />{label}</button>)}
      </div>
    </details>}
  </div>
</header>;
};

function NotificationMenu({ onNavigate }) {
  const [notifications, setNotifications] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (document.hidden) return;
      try {
        const rows = await fetchNotifications();
        if (!cancelled) {
          setNotifications(rows);
          setError('');
        }
      } catch (requestError) {
        if (!cancelled) setError(requestError.message || 'Could not load notifications.');
      }
    };
    load();
    const intervalId = window.setInterval(load, 60_000);
    return () => { cancelled = true; window.clearInterval(intervalId); };
  }, []);

  const unreadCount = notifications.filter(notification => !notification.readAt).length;
  const openNotification = async (event, notification) => {
    event.currentTarget.closest('details')?.removeAttribute('open');
    if (!notification.readAt) {
      const prevReadAt = notification.readAt;
      const optimisticReadAt = new Date().toISOString();
      setError('');
      setNotifications(rows => rows.map(row => row.id === notification.id ? { ...row, readAt: optimisticReadAt } : row));
      try {
        await markNotificationRead(notification.id);
      } catch (requestError) {
        setNotifications(rows => rows.map(row => row.id === notification.id ? { ...row, readAt: prevReadAt } : row));
        setError(requestError.message || 'Could not mark notification as read.');
      }
    }
    onNavigate?.(notification.href);
  };

  return <details className="crm-account-menu">
    <summary className="dashboard-icon-button relative" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}>
      <span className="inline-flex"><Bell size={18} aria-hidden="true" /></span>
      {unreadCount > 0 && <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-4 rounded-full bg-[var(--danger)] px-1 text-[9px] font-bold leading-4 text-white">{unreadCount > 9 ? '9+' : unreadCount}</span>}
    </summary>
    <div className="crm-account-dropdown w-80 max-w-[calc(100vw-2rem)]">
      <strong>Notifications</strong>
      {error && <p role="alert" className="crm-account-error">{error}</p>}
      {!notifications.length && !error ? <p className="py-2 text-sm text-[var(--ink-muted)]">You’re all caught up.</p>
        : <div className="max-h-96 overflow-y-auto">
          {notifications.map(notification => <button key={notification.id} type="button" onClick={event => openNotification(event, notification)}
            className={`w-full whitespace-normal text-left ${notification.readAt ? 'opacity-75' : 'bg-[var(--primary-subtle)]'}`}>
            <span className="block text-sm font-semibold">{notification.title}</span>
            <span className="mt-1 block text-xs text-[var(--ink-muted)]">{notification.body}</span>
          </button>)}
        </div>}
    </div>
  </details>;
}
