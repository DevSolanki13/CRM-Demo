import { LeadsSkeleton } from './skeletons/LeadsSkeleton.jsx';
import { useState } from 'react';
import { Repeat, Edit3, ArrowRightLeft, Archive, Phone, Mail } from 'lucide-react';
import { RecordPagination } from './RecordPagination.jsx';
import { RecurringCycleDialog } from './RecurringCycleDialog.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { recurrenceLabel, CYCLE_OUTCOMES } from '../../shared/leadRecurrence.js';
import {
  formatDate,
  formatShortDate,
  getOwnerInitials,
  getOwnerAvatarTone,
  getLocalDateInputValue,
  getRecurringLeadRenewalStatus,
} from '../utils/crmHelpers.js';

export const RECURRING_VIEWS = [['All', 'All recurring'], ['overdue', 'Overdue'], ['today', 'Due today'], ['upcoming', 'Next 10 days'],
['overdue_followups', 'Overdue Follow-ups'], ['awaiting', 'Awaiting confirmation'], ['missing', 'Missing monthly update'], ['unassigned', 'Unassigned'], ['paused', 'Paused']];

export function RecurringLeadsPanel({ page, users, currentUser, onChanged, onEdit, onOpen, onOpenFollowUp, onArchive, stages = [], hideRecords = false }) {
  const [selected, setSelected] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteError, setDeleteError] = useState('');
  const [confirmArchiveLead, setConfirmArchiveLead] = useState(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const today = getLocalDateInputValue();
  const managed = ['Admin', 'Coordinator', 'Manager'].includes(currentUser.role);
  const isAdmin = currentUser.role === 'Admin';
  const allSelected = page.items.length > 0 && page.items.every(lead => selectedIds.includes(lead.id));
  const toggleAll = () => setSelectedIds(allSelected ? [] : page.items.map(lead => lead.id));
  const toggleOne = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  const changed = async () => { page.retry(); await onChanged?.(); };
  const archive = lead => {
    if (!onArchive) return;
    setConfirmArchiveLead(lead);
  };
  const executeArchive = async () => {
    if (!confirmArchiveLead || !onArchive) return;
    setIsArchiving(true);
    setDeleteError('');
    try {
      await onArchive(confirmArchiveLead.id);
      setConfirmArchiveLead(null);
      await changed();
    } catch (error) {
      setDeleteError(error.message || 'Could not archive this lead.');
      setConfirmArchiveLead(null);
    } finally {
      setIsArchiving(false);
    }
  };
  if (page.loading) return <LeadsSkeleton recurring />;
  return <section aria-label="Recurring leads" className="flex min-h-0 flex-1 flex-col">
    {deleteError && <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-sm text-[var(--danger)] shrink-0">{deleteError}</p>}
    {page.error && <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-sm text-[var(--danger)] shrink-0">Could not load recurring leads. <button type="button" onClick={page.retry} className="font-semibold underline">Retry</button></p>}
    {!hideRecords && !page.loading && !page.error && !page.items.length && <div className="p-8 text-center shrink-0 bg-transparent"><Repeat className="mx-auto mb-2 text-[var(--primary)]" /><p className="text-sm font-semibold">No recurring leads match these filters.</p><p className="mt-1 text-sm text-[var(--ink-muted)]">Reset filters or add a recurring lead.</p></div>}
    {!hideRecords && !!page.items.length && <div className="crm-excel-wrap">
      <table className="crm-excel-table hidden min-w-[920px] md:table"><thead><tr>
        <th scope="col" className="crm-excel-check">
          <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all recurring leads"
            className="cursor-pointer" />
        </th>
        {[
          { label: 'Lead', cls: 'w-[20%]' },
          { label: 'Contact', cls: 'w-[19%]' },
          { label: 'Status', cls: 'w-[16%]' },
          { label: 'Owner', cls: 'w-[13%]' },
          { label: 'Next purchase', cls: 'w-[14%]' },
          { label: 'Follow-up', cls: 'w-[12%]' },
        ].map(({ label, cls }) => (
          <th scope="col" key={label} className={cls}>{label}</th>
        ))}
        <th scope="col" className="crm-excel-sticky-actions text-right w-[108px] min-w-[108px]">Actions</th>
      </tr></thead><tbody>{page.items.map((lead) => {
        const overdue = !lead.recurrencePaused && (lead.nextRecurrenceDate < today || (lead.nextFollowUpDate && lead.nextFollowUpDate < today));
        const followUp = lead.activeRecurringFollowUp;
        const canOpenFollowUp = Boolean(followUp && (managed || followUp.assigneeId === currentUser.id));
        const overdueFollowUp = Boolean(lead.hasOverdueFollowUp || (followUp &&
          (followUp.status === 'overdue' || followUp.dueDate < today)));
        const missing = !lead.lastRecurringReviewDate || lead.lastRecurringReviewDate.slice(0, 7) < today.slice(0, 7);
        const renewalStatus = getRecurringLeadRenewalStatus(lead, today, stages);
        const leadName = lead.contactName || lead.title;
        const companyName = lead.companyName?.trim();
        const ownerLabel = lead.ownerName || 'Unassigned';
        const isSelected = selectedIds.includes(lead.id);
        return <tr
          key={lead.id}
          onClick={event => {
            if (event.target.closest('button') || event.target.closest('input') || event.target.closest('a')) return;
            onOpen?.(lead);
          }}
          className={`cursor-pointer ${isSelected ? 'is-selected' : ''}`}
        >
          <td className="crm-excel-check">
            <input type="checkbox" checked={isSelected} onChange={() => toggleOne(lead.id)} aria-label={`Select ${leadName}`}
              className="cursor-pointer" />
          </td>
          <td>
            <button type="button" onClick={() => onOpen?.(lead)} className="block text-left underline-offset-2 hover:text-[var(--primary)] hover:underline cursor-pointer min-w-0 max-w-full">
              <span className="block text-[13px] font-semibold text-[var(--ink)] leading-snug truncate">{leadName}</span>
              {companyName && companyName.toLowerCase() !== leadName.toLowerCase() && <span className="mt-0.5 block text-[11px] font-normal text-[var(--ink-muted)] truncate">{companyName}</span>}
            </button>
          </td>
          <td>
            {lead.contactEmail || lead.contactPhone ? (
              <div className="space-y-0.5">
                {lead.contactPhone && (
                  <a href={`tel:${lead.contactPhone}`} className="inline-flex items-center gap-1.5 text-[12px] text-[var(--ink-muted)] hover:text-[var(--ink)] tabular-nums truncate">
                    <Phone className="w-3 h-3 shrink-0 opacity-60" aria-hidden="true" />
                    <span className="truncate">{lead.contactPhone}</span>
                  </a>
                )}
                {lead.contactEmail && (
                  <a href={`mailto:${lead.contactEmail}`} className="flex items-center gap-1.5 text-[11.5px] text-[var(--primary-ink,var(--primary))] hover:underline truncate">
                    <Mail className="w-3 h-3 shrink-0 opacity-70" aria-hidden="true" />
                    <span className="truncate">{lead.contactEmail}</span>
                  </a>
                )}
              </div>
            ) : (
              <span className="text-[var(--ink-muted)] opacity-50">—</span>
            )}
          </td>
          <td>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${renewalStatus.badgeClass}`}>
                <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" aria-hidden="true" />
                {renewalStatus.label}
              </span>
              {overdueFollowUp && <span className="inline-block rounded-full bg-[var(--danger-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--danger)]">Overdue</span>}
            </div>
            <span className="sr-only">{CYCLE_OUTCOMES[lead.recurrenceState] || 'Awaiting response'}.</span>
            <p className="mt-1 inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] text-[var(--ink-muted)]">
              {missing && !lead.recurrencePaused && <span className="h-1.5 w-1.5 rounded-full bg-[var(--danger)] shrink-0" aria-hidden="true" />}
              <span>{lead.recurrencePaused ? 'Paused' : missing ? 'Update needed' : `Reviewed ${formatShortDate(lead.lastRecurringReviewDate)}`}</span>
            </p>
          </td>
          <td>
            <div className="inline-flex items-center gap-2 min-w-0">
              <span className={`crm-owner-avatar ${getOwnerAvatarTone(ownerLabel)}`} aria-hidden="true">
                {getOwnerInitials(ownerLabel)}
              </span>
              <span className={`text-[12px] truncate ${lead.ownerName ? 'text-[var(--ink)] font-medium' : 'text-[var(--ink-muted)]'}`}>
                {ownerLabel}
              </span>
            </div>
          </td>
          <td className="whitespace-nowrap">
            <div className="text-[12.5px] font-medium text-[var(--ink)] tabular-nums" title={formatDate(lead.nextRecurrenceDate) || undefined}>
              {formatDate(lead.nextRecurrenceDate) || '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-[var(--ink-muted)]">{recurrenceLabel(lead)}</div>
          </td>
          <td className="whitespace-nowrap">
            <div className={`text-[12.5px] tabular-nums ${overdue ? 'font-semibold text-[var(--danger)]' : 'text-[var(--ink)]'}`} title={formatDate(lead.nextFollowUpDate) || undefined}>
              {lead.nextFollowUpDate ? `Due ${formatShortDate(lead.nextFollowUpDate)}` : '—'}
            </div>
            {lead.lastContactedDate && (
              <div className="mt-0.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                Last {formatShortDate(lead.lastContactedDate)}
              </div>
            )}
          </td>
          <td className="crm-excel-sticky-actions"><div className="crm-excel-row-actions flex items-center justify-end gap-0.5">
            {canOpenFollowUp && <button type="button" aria-label={`${followUp.assigneeId === currentUser.id ? 'Complete' : 'View'} follow-up for ${lead.title}`}
              title={`Cycle ${followUp.cycleNumber} follow-up · Due ${formatDate(followUp.dueDate)}`}
              onClick={() => onOpenFollowUp?.(lead, followUp.id)}
              className="rounded px-1.5 py-1 text-[10px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-subtle)] cursor-pointer">
              {followUp.assigneeId === currentUser.id ? 'Follow-up' : 'View'}
            </button>}
            {isAdmin && <button type="button" aria-label={`Edit schedule for ${lead.title}`} title="Edit lead and repeat schedule" onClick={() => onEdit(lead)} className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--canvas)] hover:text-[var(--ink)] cursor-pointer"><Edit3 size={14} aria-hidden="true" /></button>}
            <button type="button" aria-label={lead.recurrencePaused ? 'View cycle' : 'Update cycle'} title={lead.recurrencePaused ? 'View cycle history and resume schedule' : 'Update cycle, confirmation, and monthly review'} onClick={() => setSelected(lead)} className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--canvas)] hover:text-[var(--ink)] cursor-pointer"><ArrowRightLeft size={14} aria-hidden="true" /></button>
            {managed && onArchive && <button type="button" aria-label={`Archive ${lead.title}`} title="Archive lead and preserve history" onClick={() => archive(lead)} className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--canvas)] hover:text-[var(--ink)] cursor-pointer"><Archive size={14} aria-hidden="true" /></button>}
          </div></td>
        </tr>;
      })}</tbody></table>
      <ul className="divide-y divide-[var(--border)] md:hidden">{page.items.map(lead => {
        const renewalStatus = getRecurringLeadRenewalStatus(lead, today, stages);
        const leadName = lead.contactName || lead.title;
        const companyName = lead.companyName?.trim();
          const followUp = lead.activeRecurringFollowUp;
          const canOpenFollowUp = Boolean(followUp && (managed || followUp.assigneeId === currentUser.id));
          const overdueFollowUp = Boolean(lead.hasOverdueFollowUp || (followUp &&
            (followUp.status === 'overdue' || followUp.dueDate < today)));
        return <li key={lead.id} className="space-y-3 p-4">
          <button type="button" onClick={() => onOpen?.(lead)} className="block text-left text-[var(--primary)]">
            <span className="block font-semibold">{leadName}</span>
            {companyName && companyName !== leadName && <span className="mt-0.5 block text-xs font-normal text-[var(--ink-muted)]">{companyName}</span>}
          </button><p className="text-sm text-[var(--ink-muted)]">{lead.ownerName || 'Unassigned'}</p>
          <dl className="grid grid-cols-2 gap-3 text-sm"><div><dt className="text-xs text-[var(--ink-muted)]">Expected purchase</dt><dd>{formatDate(lead.nextRecurrenceDate)}</dd></div><div><dt className="text-xs text-[var(--ink-muted)]">Next follow-up</dt><dd>{formatDate(lead.nextFollowUpDate) || 'See Tasks'}</dd></div><div><dt className="text-xs text-[var(--ink-muted)]">Schedule</dt><dd>{recurrenceLabel(lead)}</dd></div><div><dt className="text-xs text-[var(--ink-muted)]">Monthly review</dt><dd>{lead.recurrencePaused ? 'Paused' : lead.lastRecurringReviewDate?.slice(0, 7) === today.slice(0, 7) ? 'Updated' : 'Update needed'}</dd></div></dl>
          <div><span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold border ${renewalStatus.badgeClass}`}>{renewalStatus.label}</span></div>
          {overdueFollowUp && <p className="text-sm font-bold text-[var(--danger)]">Overdue follow-up</p>}
          {!lead.recurrencePaused && (lead.nextRecurrenceDate < today || (lead.nextFollowUpDate && lead.nextFollowUpDate < today)) && <p className="text-sm font-semibold text-[var(--danger)]">Action overdue</p>}
          {canOpenFollowUp && <button type="button" aria-label={`${followUp.assigneeId === currentUser.id ? 'Complete' : 'View'} follow-up for ${lead.title}`}
            onClick={() => onOpenFollowUp?.(lead, followUp.id)}
            className="min-h-10 rounded-lg border border-[var(--primary-border)] bg-[var(--primary-subtle)] px-3 py-2 text-left text-sm font-semibold text-[var(--primary)]">
            {followUp.assigneeId === currentUser.id ? 'Complete follow-up' : 'View follow-up'}
            <span className="mt-0.5 block text-[11px] font-normal text-[var(--ink-muted)]">Cycle {followUp.cycleNumber} · Due {formatDate(followUp.dueDate)}</span>
          </button>}
          <button type="button" onClick={() => setSelected(lead)} className="min-h-10 rounded-lg bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-white">{lead.recurrencePaused ? 'View cycle' : 'Update cycle'}</button>
          {currentUser.role === 'Admin' && <button type="button" onClick={() => onEdit(lead)} className="ml-2 min-h-10 px-3 text-sm text-[var(--primary)]">Edit schedule</button>}
          {managed && onArchive && <button type="button" onClick={() => archive(lead)} className="ml-2 min-h-10 px-3 text-sm font-semibold text-[var(--ink-muted)]">Archive</button>}
        </li>;
      })}</ul>
    </div>}
    {!hideRecords && <div className="crm-excel-footer"><RecordPagination page={page} label="recurring leads" /></div>}
    {selected && <RecurringCycleDialog key={selected.id} lead={selected} currentUser={currentUser} onClose={() => setSelected(null)} onChanged={changed} />}
    <ConfirmDialog
      isOpen={Boolean(confirmArchiveLead)}
      title={confirmArchiveLead ? `Archive “${confirmArchiveLead.title}”?` : ''}
      description="Pending follow-ups will be cancelled and its history preserved."
      confirmLabel="Archive lead"
      cancelLabel="Cancel"
      tone="primary"
      isSubmitting={isArchiving}
      onConfirm={executeArchive}
      onCancel={() => !isArchiving && setConfirmArchiveLead(null)}
    />
  </section>;
}
