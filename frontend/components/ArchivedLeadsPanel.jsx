import { useState } from 'react';
import { Archive, Trash2 } from 'lucide-react';
import { RecordPagination } from './RecordPagination.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { formatDate, formatRelativeDate, getOwnerInitials, getOwnerAvatarTone } from '../utils/crmHelpers.js';

export function ArchivedLeadsPanel({ page, search, onDeleteLead }) {
  const [deleteError, setDeleteError] = useState('');
  const [confirmLead, setConfirmLead] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const allSelected = page.items.length > 0 && page.items.every(lead => selectedIds.includes(lead.id));
  const toggleAll = () => setSelectedIds(allSelected ? [] : page.items.map(lead => lead.id));
  const toggleOne = (id) => setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const deleteLead = lead => setConfirmLead(lead);

  const executeDelete = async () => {
    if (!confirmLead) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await onDeleteLead(confirmLead.id);
      setConfirmLead(null);
      page.retry();
    } catch (error) {
      setDeleteError(error.message || 'Could not delete this archived lead.');
      setConfirmLead(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (page.loading) return <p className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 text-sm text-[var(--ink-muted)]">Loading archived leads…</p>;
  if (page.error) return <p role="alert" className="rounded-xl border border-[var(--danger-border)] bg-[var(--surface)] p-6 text-sm text-[var(--danger)]">Could not load archived leads: {page.error}</p>;

  return <section aria-label="Archived leads" className="flex min-h-0 flex-1 flex-col">
    {deleteError && <p role="alert" className="rounded-lg border border-[var(--danger-border)] bg-[var(--surface)] p-3 text-sm text-[var(--danger)]">{deleteError}</p>}
    <p className="flex shrink-0 items-center gap-1.5 py-2 text-[10px] text-[var(--ink-muted)]"><Archive size={13} aria-hidden="true" />Archived leads are hidden from active work. Permanent deletion is available to admins.</p>
    {!page.items.length ? (
      <div className="px-4 py-12 text-center text-sm text-[var(--ink-muted)] bg-transparent">
        {search ? 'No archived leads match your search.' : 'No archived leads.'}
      </div>
    ) : (
    <>
    <div className="crm-excel-wrap">
      <table className="crm-excel-table min-w-[760px]">
        <thead>
          <tr>
            <th scope="col" className="crm-excel-check">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all archived leads"
                className="cursor-pointer" />
            </th>
            <th scope="col" className="w-[24%]">Lead</th>
            <th scope="col" className="w-[22%]">Contact</th>
            <th scope="col" className="w-[12%]">Type</th>
            <th scope="col" className="w-[20%]">Owner</th>
            <th scope="col" className="w-[14%]">Archived</th>
            <th scope="col" className="crm-excel-sticky-actions text-right w-[76px] min-w-[76px]">Action</th>
          </tr>
        </thead>
        <tbody>
          {page.items.map((lead) => {
            const isSelected = selectedIds.includes(lead.id);
            const ownerLabel = lead.ownerName || 'Unassigned';
            const reachValue = lead.contactPhone || lead.contactEmail || '';
            return <tr key={lead.id} className={isSelected ? 'is-selected' : ''}>
              <td className="crm-excel-check">
                <input type="checkbox" checked={isSelected} onChange={() => toggleOne(lead.id)} aria-label={`Select ${lead.title}`}
                  className="cursor-pointer" />
              </td>
              <td>
                <div className="text-[13px] font-semibold text-[var(--ink)] leading-snug truncate">{lead.title}</div>
                {lead.companyName && lead.companyName.trim().toLowerCase() !== (lead.title || '').trim().toLowerCase() && (
                  <div className="text-[11px] text-[var(--ink-muted)] mt-0.5 truncate">{lead.companyName}</div>
                )}
              </td>
              <td>
                {lead.contactName && lead.contactName.trim().toLowerCase() !== (lead.title || '').trim().toLowerCase() ? (
                  <>
                    <div className="text-[12.5px] text-[var(--ink)] truncate">{lead.contactName}</div>
                    {reachValue && <div className="text-[11px] text-[var(--ink-muted)] tabular-nums mt-0.5 truncate">{reachValue}</div>}
                  </>
                ) : reachValue ? (
                  <div className="text-[12px] text-[var(--ink-muted)] tabular-nums truncate">{reachValue}</div>
                ) : (
                  <span className="text-[var(--ink-muted)] opacity-50">—</span>
                )}
              </td>
              <td>
                <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-medium ${lead.isRecurring ? 'bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]' : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'}`}>
                  {lead.isRecurring ? 'Recurring' : 'Standard'}
                </span>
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
              <td className="text-[12px] text-[var(--ink-muted)] tabular-nums whitespace-nowrap" title={formatDate(lead.archivedAt) || undefined}>
                {formatRelativeDate(lead.archivedAt) || '—'}
              </td>
              <td className="crm-excel-sticky-actions text-right">
                <button
                  type="button"
                  onClick={() => deleteLead(lead)}
                  aria-label={`Delete permanently: ${lead.title}`}
                  title="Delete permanently"
                  className="crm-excel-row-actions inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--danger-bg)] hover:text-[var(--danger)] transition-colors cursor-pointer"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </td>
            </tr>;
          })}
        </tbody>
      </table>
    </div>
    <div className="crm-excel-footer"><RecordPagination page={page} label="archived leads" /></div>
    </>
    )}
    <ConfirmDialog
      isOpen={Boolean(confirmLead)}
      title={confirmLead ? `Permanently delete “${confirmLead.title}”?` : ''}
      description="This removes the lead’s recurring history, linked tasks, notes, and activities. Linked deals remain in the pipeline without a lead link. This cannot be undone."
      confirmLabel="Delete permanently"
      cancelLabel="Cancel"
      tone="danger"
      isSubmitting={isDeleting}
      onConfirm={executeDelete}
      onCancel={() => !isDeleting && setConfirmLead(null)}
    />
  </section>;
}
