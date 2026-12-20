import { LeadsSkeleton } from './skeletons/LeadsSkeleton.jsx';
import { useState } from 'react';
import { Repeat, Edit3, ArrowRightLeft, Archive } from 'lucide-react';
import { RecordPagination } from './RecordPagination.jsx';
import { RecurringCycleDialog } from './RecurringCycleDialog.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { recurrenceLabel, CYCLE_OUTCOMES } from '../../shared/leadRecurrence.js';
import { formatDate, getLocalDateInputValue, getRecurringLeadRenewalStatus } from '../utils/crmHelpers.js';

const filterClass = 'min-h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-xs focus-visible:outline-2 focus-visible:outline-[var(--primary)]';
const views = [['All', 'All recurring'], ['overdue', 'Overdue'], ['today', 'Due today'], ['upcoming', 'Next 10 days'],
['overdue_followups', 'Overdue Follow-ups'], ['awaiting', 'Awaiting confirmation'], ['missing', 'Missing monthly update'], ['unassigned', 'Unassigned'], ['paused', 'Paused']];

export function RecurringLeadsPanel({ page, search, onSearch, owner, onOwner, sort, onSort, view, onView,
  users, currentUser, onChanged, onEdit, onOpen, onOpenFollowUp, onArchive, stages = [], hideRecords = false }) {
  const [selected, setSelected] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [confirmArchiveLead, setConfirmArchiveLead] = useState(null);
  const [isArchiving, setIsArchiving] = useState(false);
  const today = getLocalDateInputValue();
  const managed = ['Admin', 'Coordinator', 'Manager'].includes(currentUser.role);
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
    <div className="flex min-h-[52px] shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border)] py-2">
      <label className="min-w-[190px] flex-1"><span className="sr-only">Search recurring leads</span><input aria-label="Search recurring leads" className={`${filterClass} block w-full`} type="search" value={search} onChange={event => onSearch(event.target.value)} placeholder="Search name, contact or company" /></label>
      {managed && <select aria-label="Responsible rep" className={filterClass} value={owner} onChange={event => onOwner(event.target.value)}>
        <option value="All">Owner: All</option>{users.filter(user => user.active !== false).map(user => <option key={user.id} value={user.id}>Owner: {user.name}</option>)}
      </select>}
      <select aria-label="Recurring lead view" className={filterClass} value={view} onChange={event => onView(event.target.value)}>
        {views.filter(([id]) => managed || id !== 'unassigned').map(([id, label]) => <option key={id} value={id}>{label}{page.facets?.[id] != null ? ` (${page.facets[id]})` : ''}</option>)}
      </select>
      <select aria-label="Sort recurring leads" className={filterClass} value={sort} onChange={event => onSort(event.target.value)}><option value="recurrence-asc">Sort: Expected purchase</option><option value="title-asc">Sort: Name</option></select>
      <button type="button" className="min-h-9 rounded-md px-2 text-xs font-medium text-[var(--primary)] hover:bg-[var(--primary-subtle)]" onClick={() => { onSearch(''); onOwner('All'); onView('All'); onSort('recurrence-asc'); }}>Reset</button>
    </div>
    {deleteError && <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-sm text-[var(--danger)] shrink-0">{deleteError}</p>}
    {page.error && <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-sm text-[var(--danger)] shrink-0">Could not load recurring leads. <button type="button" onClick={page.retry} className="font-semibold underline">Retry</button></p>}
    {!hideRecords && !page.loading && !page.error && !page.items.length && <div className="p-8 text-center shrink-0 bg-transparent"><Repeat className="mx-auto mb-2 text-[var(--primary)]" /><p className="text-sm font-semibold">No recurring leads match these filters.</p><p className="mt-1 text-sm text-[var(--ink-muted)]">Reset filters or add a recurring lead.</p></div>}
    {!hideRecords && !!page.items.length && <div className="min-h-0 flex-1 overflow-auto border-x border-t border-[var(--border)] bg-[var(--surface)]">
      <table className="hidden w-full text-left text-xs md:table"><thead className="sticky top-0 z-10 border-b border-[var(--border)] bg-[var(--canvas)] text-[10px] uppercase text-[var(--ink-muted)] shadow-xs"><tr>
        {['Lead name', 'Email / phone', 'Status', 'Assigned employee', 'Recurrence date', 'Next recurrence', 'Next follow-up', 'Last contacted', 'Actions'].map(label => <th scope="col" className={`px-3 py-2.5 font-semibold ${label === 'Actions' ? 'text-right' : ''}`} key={label}>{label}</th>)}
      </tr></thead><tbody className="divide-y divide-[var(--border)]">{page.items.map(lead => {
        const overdue = !lead.recurrencePaused && (lead.nextRecurrenceDate < today || (lead.nextFollowUpDate && lead.nextFollowUpDate < today));
        const followUp = lead.activeRecurringFollowUp;
        const canOpenFollowUp = Boolean(followUp && (managed || followUp.assigneeId === currentUser.id));
        const overdueFollowUp = Boolean(lead.hasOverdueFollowUp || (followUp &&
          (followUp.status === 'overdue' || followUp.dueDate < today)));
        const missing = !lead.lastRecurringReviewDate || lead.lastRecurringReviewDate.slice(0, 7) < today.slice(0, 7);
        const renewalStatus = getRecurringLeadRenewalStatus(lead, today, stages);
        const leadName = lead.contactName || lead.title;
        const companyName = lead.companyName?.trim();
        return <tr key={lead.id} className="even:bg-[var(--canvas)]/70 hover:bg-[var(--primary-subtle)]/60">
          <td className="min-w-40 max-w-56 px-4 py-3"><button type="button" onClick={() => onOpen?.(lead)} className="block text-left underline-offset-2 hover:text-[var(--primary)] hover:underline">
            <span className="block font-bold text-[var(--ink)]">{leadName}</span>
            {companyName && companyName !== leadName && <span className="mt-0.5 block text-[10px] font-normal text-[var(--ink-muted)]">{companyName}</span>}
          </button></td>
          <td className="min-w-44 px-4 py-3"><div>{lead.contactEmail ? <a href={`mailto:${lead.contactEmail}`} className="text-[var(--primary)] hover:underline">{lead.contactEmail}</a> : '—'}</div><div className="mt-0.5 text-[10px] text-[var(--ink-muted)]">{lead.contactPhone ? <a href={`tel:${lead.contactPhone}`} className="hover:underline">{lead.contactPhone}</a> : '—'}</div></td>
          <td className="min-w-36 px-4 py-3"><span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow-2xs border ${renewalStatus.badgeClass}`}>{renewalStatus.label}</span>{overdueFollowUp && <span className="mt-1 inline-block rounded-full border border-[var(--danger-border)] bg-[var(--danger-bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--danger)]">Overdue follow-up</span>}<span className="sr-only">{CYCLE_OUTCOMES[lead.recurrenceState] || 'Awaiting response'}.</span><p className={`mt-1 whitespace-nowrap text-[10px] ${missing && !lead.recurrencePaused ? 'font-semibold text-[var(--danger)]' : 'text-[var(--ink-muted)]'}`}>{lead.recurrencePaused ? 'Paused' : missing ? 'Monthly update needed' : `Reviewed ${formatDate(lead.lastRecurringReviewDate)}`}</p></td>
          <td className="px-4 py-3 text-[var(--ink)]">{lead.ownerName || 'Unassigned'}</td>
          <td className="whitespace-nowrap px-4 py-3 text-[var(--ink-muted)]">{formatDate(lead.recurrenceDate) || '—'}<span className="mt-1 block text-[10px]">{recurrenceLabel(lead)}</span></td>
          <td className="whitespace-nowrap px-4 py-3">{formatDate(lead.nextRecurrenceDate) || '—'}</td>
          <td className="whitespace-nowrap px-4 py-3">{formatDate(lead.nextFollowUpDate) || '—'}{overdue && <span className="mt-1 block text-[10px] font-semibold text-[var(--danger)]">Action overdue</span>}</td>
          <td className="whitespace-nowrap px-4 py-3 text-[var(--ink-muted)]">{formatDate(lead.lastContactedDate) || '—'}</td>
          <td className="px-3 py-3"><div className="flex items-center justify-end gap-0.5">
            {canOpenFollowUp && <button type="button" aria-label={`${followUp.assigneeId === currentUser.id ? 'Complete' : 'View'} follow-up for ${lead.title}`}
              title={`Cycle ${followUp.cycleNumber} follow-up · Due ${formatDate(followUp.dueDate)}`}
              onClick={() => onOpenFollowUp?.(lead, followUp.id)}
              className="min-h-9 rounded-lg px-2.5 text-[11px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]">
              {followUp.assigneeId === currentUser.id ? 'Complete follow-up' : 'View follow-up'}
            </button>}
            {currentUser.role === 'Admin' && <button type="button" aria-label={`Edit schedule for ${lead.title}`} title="Edit lead and repeat schedule" onClick={() => onEdit(lead)} className="rounded-lg p-2 text-[var(--ink-muted)] hover:bg-[var(--border)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]"><Edit3 size={15} aria-hidden="true" /></button>}
            <button type="button" aria-label={lead.recurrencePaused ? 'View cycle' : 'Update cycle'} title={lead.recurrencePaused ? 'View cycle history and resume schedule' : 'Update cycle, confirmation, and monthly review'} onClick={() => setSelected(lead)} className="rounded-lg p-2 text-[var(--ink-muted)] hover:bg-[var(--border)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]"><ArrowRightLeft size={15} aria-hidden="true" /></button>
            {managed && onArchive && <button type="button" aria-label={`Archive ${lead.title}`} title="Archive lead and preserve history" onClick={() => archive(lead)} className="rounded-lg p-2 text-[var(--ink-muted)] hover:bg-[var(--border)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]"><Archive size={15} aria-hidden="true" /></button>}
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
    {!hideRecords && <div className="shrink-0 border-x border-b border-[var(--border)] bg-[var(--surface)] px-3"><RecordPagination page={page} label="recurring leads" /></div>}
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
