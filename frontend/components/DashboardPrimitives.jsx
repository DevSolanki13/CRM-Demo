import React, { useState } from 'react';
import { CountUpValue, SeededEmptyMark } from './SeededMarks.jsx';

function formatAnimatedMetric(raw) {
  const str = String(raw ?? '');
  const match = str.match(/^([^0-9.-]*)(-?\d+(?:\.\d+)?)(.*)$/);
  if (!match) return str;
  const [, prefix, numStr, suffix] = match;
  const target = Number(numStr);
  if (!Number.isFinite(target)) return str;
  const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
  return (
    <CountUpValue
      value={target}
      cacheKey={`metric:${prefix}:${suffix}:${numStr}`}
      format={(n) => `${prefix}${decimals > 0 ? n.toFixed(decimals) : Math.round(n).toLocaleString()}${suffix}`}
    />
  );
}

export function Avatar({ name = 'Unassigned', src, size = 'normal' }) {
  const [failedSource, setFailedSource] = useState(null);
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?';
  return <span className={'crm-avatar crm-avatar--' + size} title={name} aria-label={name}>
    {src && failedSource !== src ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailedSource(src)} /> : <span aria-hidden="true">{initials}</span>}
  </span>;
}

export function StatusBadge({ children, tone = 'info' }) {
  return <span className={'dashboard-badge dashboard-badge--' + tone}>{children}</span>;
}

export function MetricCard({ label, value, context, icon: Icon, danger = false, progress = null, onClick, title }) {
  const pct = progress ? Math.max(0, Math.min(100, Math.round(progress.percent || 0))) : 0;
  const content = <><div className="dashboard-metric-copy"><span className="dashboard-metric-label">{label}</span>
    <strong className="dashboard-metric-value tabular-nums" title={title}>{formatAnimatedMetric(value)}</strong>
    <span className="dashboard-metric-context">{context}</span>
    {progress && <div className="dashboard-metric-progress">
      <div className="dashboard-metric-progress-track relative" aria-hidden="true">
        <span className="dashboard-metric-progress-fill" style={{ transform: `scaleX(${pct / 100})` }} />
        {Number.isFinite(progress.todayPct) && (
          <span
            title={`Today pace: ${Math.round(progress.todayPct)}%`}
            className="absolute top-[-2px] bottom-[-2px] w-[2px] bg-[var(--ink)]/55 rounded-full"
            style={{ left: `${Math.max(2, Math.min(98, progress.todayPct))}%` }}
          />
        )}
      </div>
      <div className="dashboard-metric-progress-meta">
        <span>{progress.label}</span>
        <span>{pct}%</span>
      </div>
    </div>}
    </div>
    <span className="dashboard-metric-icon"><Icon size={18} strokeWidth={1.7} aria-hidden="true" /></span></>;
  const className = 'dashboard-metric' + (danger ? ' dashboard-metric--danger' : '');
  return onClick ? <button type="button" className={className} onClick={onClick}>{content}</button> : <div className={className}>{content}</div>;
}

export function DashboardPanel({ title, description, action, children, className = '', id }) {
  return <section className={'dashboard-panel ' + className} id={id} aria-label={title}>
    <div className="dashboard-panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>{children}
  </section>;
}

export function DashboardEmptyState({ title, children }) {
  return <div className="dashboard-empty"><SeededEmptyMark seed={title} /><strong>{title}</strong>{children && <p>{children}</p>}</div>;
}
