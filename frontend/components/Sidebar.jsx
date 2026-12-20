import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, BarChart3, Building2, CheckSquare, ChevronDown, ChevronUp, Contact, FileSpreadsheet, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen, Plug, RefreshCw, Settings, Users, Users2, X } from 'lucide-react';
import { Avatar } from './DashboardPrimitives.jsx';
import { BrandLogo } from './BrandLogo.jsx';
import { useSlidingIndicator } from './SlidingTabs.jsx';
import { canAccessPage } from '../../shared/accessPolicy.js';

const modules = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'leads', label: 'Leads', icon: Users },
  { id: 'contacts', label: 'Contacts', icon: Contact },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'employees', label: 'Team & workload', icon: Users2 },
  { id: 'reports', label: 'Reports', icon: BarChart3 },
];
const tools = [
  { id: 'connections', label: 'Your connections', icon: Plug },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function SidebarContent({ activeTab, userRole, currentUser, branding, pendingTasksCount, renewalsDueCount, navigate, navigateToLeadSection, onPrefetch, onOpenImportExport, onLogout, onClose, isCollapsed = false, onToggleCollapse }) {
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const navRef = useRef(null);
  const navIndicator = useSlidingIndicator(navRef, `${activeTab}:${isCollapsed}`);
  useEffect(() => {
    if (isCollapsed) setIsProfileOpen(false);
  }, [isCollapsed]);
  useEffect(() => {
    if (!isProfileOpen) return;
    const onPointerDown = event => {
      if (!profileRef.current?.contains(event.target)) setIsProfileOpen(false);
    };
    const onKeyDown = event => {
      if (event.key === 'Escape') setIsProfileOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isProfileOpen]);
  const renderItems = items => items.filter(item => canAccessPage(currentUser, item.id)).map(item => {
    const Icon = item.icon, active = activeTab === item.id;
    const count = item.id === 'tasks' ? pendingTasksCount : 0;
    return <button type="button" key={item.id} className={'crm-nav-item' + (active ? ' is-active' : '')}
      onMouseEnter={() => onPrefetch?.(item.id)} onFocus={() => onPrefetch?.(item.id)} onTouchStart={() => onPrefetch?.(item.id)}
      onClick={() => navigate(item.id)} aria-current={active ? 'page' : undefined} title={item.label}
      aria-label={item.label + (count > 0 ? ' (' + count + ')' : '')}>
      <Icon size={19} strokeWidth={1.7} aria-hidden="true" /><span className="crm-nav-label">{item.label}</span>
      {count > 0 && <span className="crm-nav-count">{count.toLocaleString()}</span>}
    </button>;
  });
  return <div className="crm-sidebar-content">
    <div className="crm-sidebar-brand"><span className="crm-brand-mark" style={{ backgroundColor: branding?.primaryColor && branding.primaryColor !== '#2563eb' ? branding.primaryColor : '#111111' }}><BrandLogo size={20} /></span>
      <div className="crm-nav-label"><strong>{branding?.appName && branding.appName !== 'Sales CRM' ? branding.appName : 'ClientDesk'}</strong><p>Your sales workspace</p></div>
      {onClose && (
        <button type="button" className="dashboard-icon-button crm-sidebar-close" onClick={onClose} aria-label="Close navigation menu"><X size={18} aria-hidden="true" /></button>
      )}
    </div>
    <nav ref={navRef} aria-label="Sales Operations Modules" className={'crm-sidebar-navigation no-scrollbar' + (navIndicator.ready ? ' has-sliding-indicator' : '')}>
      {navIndicator.ready && (
        <span
          className="crm-nav-sliding-indicator"
          aria-hidden="true"
          style={{
            transform: `translateY(${navIndicator.top}px)`,
            height: `${navIndicator.height}px`,
          }}
        />
      )}
      <p className="crm-nav-group-label">Workspace</p>{renderItems(modules)}
      <div className="crm-sidebar-tools">
        <p className="crm-nav-group-label">Tools</p>
        {renderItems(tools)}
        <button type="button" className="crm-nav-item" onClick={onOpenImportExport} title="Export CSV data" aria-label="Export CRM data as CSV spreadsheet">
          <FileSpreadsheet size={19} strokeWidth={1.7} aria-hidden="true" /><span className="crm-nav-label">Export CSV</span>
        </button>
      </div>
    </nav>
    <div className="crm-sidebar-footer">
      {renewalsDueCount > 0 && <button type="button" className="crm-sidebar-renewal" onClick={navigateToLeadSection ? () => navigateToLeadSection('recurring') : () => navigate('leads')} title={`${renewalsDueCount} ${renewalsDueCount === 1 ? 'renewal' : 'renewals'} due`} aria-label={`View ${renewalsDueCount} recurring ${renewalsDueCount === 1 ? 'order' : 'orders'}`}>
        <RefreshCw size={18} aria-hidden="true" />
        <span className="crm-nav-label">{renewalsDueCount} {renewalsDueCount === 1 ? 'renewal' : 'renewals'} due</span>
        <ArrowRight size={14} className="crm-nav-count" aria-hidden="true" />
      </button>}
      {onToggleCollapse && !onClose && (
        <button
          type="button"
          className="crm-nav-item"
          onClick={onToggleCollapse}
          aria-label={isCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
          aria-expanded={!isCollapsed}
          title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isCollapsed ? <PanelLeftOpen size={19} strokeWidth={1.7} aria-hidden="true" /> : <PanelLeftClose size={19} strokeWidth={1.7} aria-hidden="true" />}
          <span className="crm-nav-label">{isCollapsed ? 'Expand' : 'Collapse'}</span>
        </button>
      )}
      <div className="crm-sidebar-account-wrap" ref={profileRef}>
        {isProfileOpen && !isCollapsed && (
          <div className="crm-sidebar-profile-card" role="region" aria-label="Account details">
            <strong>{currentUser?.name || userRole}</strong>
            {currentUser?.email && <p>{currentUser.email}</p>}
            <span>{userRole}</span>
          </div>
        )}
        <button
          type="button"
          className="crm-sidebar-account"
          onClick={() => setIsProfileOpen(open => !open)}
          aria-expanded={isProfileOpen}
          aria-label={`Account details for ${currentUser?.name || userRole}`}
          title={currentUser?.email ? `${currentUser?.name || userRole} (${currentUser.email})` : (currentUser?.name || userRole)}
        >
          <Avatar name={currentUser?.name || userRole} src={currentUser?.avatarUrl} />
          <div className="crm-nav-label">
            <strong>{currentUser?.name || userRole}</strong>
            <p>{userRole}</p>
          </div>
          <span className="crm-nav-count crm-profile-chevron" aria-hidden="true">
            {isProfileOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
          </span>
        </button>
      </div>
      {onLogout && (
        <button type="button" className="crm-nav-item" onClick={(e) => onLogout(e.currentTarget.getBoundingClientRect())} aria-label="Sign out of CRM" title="Sign out">
          <LogOut size={19} strokeWidth={1.7} aria-hidden="true" /><span className="crm-nav-label">Sign out</span>
        </button>
      )}
    </div>
  </div>;
}

export const Sidebar = ({ activeTab, setActiveTab, userRole, currentUser, branding, pendingTasksCount = 0, renewalsDueCount = 0,
  navigateToLeadSection, onPrefetch, onOpenImportExport, onLogout, isMobileOpen = false, onCloseMobile }) => {
  const mobileRef = useRef(null);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try { return window.localStorage.getItem('crm_sidebar_collapsed') === 'true'; }
    catch { return false; }
  });
  const toggleCollapsed = () => {
    setIsCollapsed(prev => {
      const next = !prev;
      try { window.localStorage.setItem('crm_sidebar_collapsed', String(next)); } catch { /* ignore storage errors */ }
      return next;
    });
  };
  useEffect(() => {
    if (!isMobileOpen) return;
    const previousFocus = document.activeElement;
    const node = mobileRef.current;
    const focusable = () => [...node.querySelectorAll('button:not([disabled])')];
    focusable()[0]?.focus();
    const keydown = event => {
      if (event.key === 'Escape') onCloseMobile();
      if (event.key !== 'Tab') return;
      const buttons = focusable(), first = buttons[0], last = buttons.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    node.addEventListener('keydown', keydown);
    return () => { node.removeEventListener('keydown', keydown); previousFocus?.focus(); };
  }, [isMobileOpen, onCloseMobile]);
  const navigate = tab => { setActiveTab(tab); if (isMobileOpen) onCloseMobile(); };
  const props = { activeTab, userRole, currentUser, branding, pendingTasksCount, renewalsDueCount, navigate, navigateToLeadSection, onPrefetch, onOpenImportExport, onLogout };
  return <>
    <aside aria-label="Main Navigation" className={'crm-sidebar-rail' + (isCollapsed ? ' is-collapsed' : '')}>
      <SidebarContent {...props} isCollapsed={isCollapsed} onToggleCollapse={toggleCollapsed} />
    </aside>
    {isMobileOpen && <div className="crm-mobile-sidebar">
      <button type="button" className="crm-sidebar-backdrop" onClick={onCloseMobile} aria-label="Dismiss navigation" tabIndex={-1} />
      <div role="dialog" aria-modal="true" aria-label="Navigation menu" ref={mobileRef} className="crm-sidebar-expanded"><SidebarContent {...props} onClose={onCloseMobile} /></div>
    </div>}
  </>;
};
