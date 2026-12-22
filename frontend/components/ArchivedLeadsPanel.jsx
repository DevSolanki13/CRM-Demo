import { useState } from 'react';
import { Archive, Trash2, Search } from 'lucide-react';
import { RecordPagination } from './RecordPagination.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { formatDate } from '../utils/crmHelpers.js';

export function ArchivedLeadsPanel({ page, search, onSearch, onDeleteLead }) {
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
    <div className="flex min-h-[52px] shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border)] py-2">
      <label className="relative min-w-[190px] flex-1"><span className="sr-only">Search archived leads</span><Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--ink-muted)]" aria-hidden="true" />
        <input type="search" value={search} onChange={event => onSearch(event.target.value)} placeholder="Search name, contact or company" className="min-h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-9 pr-3 text-xs text-[var(--ink)] placeholder-[#8A929E] focus:border-[var(--primary)] focus:outline-none" />
      </label>
      <span className="text-[11px] text-[var(--ink-muted)]">{page.total.toLocaleString()} archived</span>
    </div>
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
            <th scope="col" className="crm-excel-num">#</th>
            <th scope="col" className="crm-excel-check">
              <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all archived leads"
                className="w-3.5 h-3.5 rounded border-[var(--border)] bg-[var(--surface)] text-[var(--primary)] cursor-pointer" />
            </th>
            <th scope="col">Lead / Company</th>
            <th scope="col">Contact</th>
            <th scope="col">Type</th>
            <th scope="col">Owner</th>
            <th scope="col">Date archived</th>
            <th scope="col" className="crm-excel-sticky-actions text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {page.items.map((lead, idx) => {
            const isSelected = selectedIds.includes(lead.id);
            const rowNum = ((page.page || 1) - 1) * (page.limit || page.items.length) + idx + 1;
            return <tr key={lead.id} className={isSelected ? 'is-selected' : ''}>
              <td className="crm-excel-num">{rowNum}</td>
              <td className="crm-excel-check">
                <input type="checkbox" checked={isSelected} onChange={() => toggleOne(lead.id)} aria-label={`Select ${lead.title}`}
                  className="w-3.5 h-3.5 rounded border-[var(--border)] bg-[var(--surface)] text-[var(--primary)] cursor-pointer" />
              </td>
              <td>
                <div className="font-semibold text-[var(--ink)]">{lead.title}</div>
                {lead.companyName && <div className="text-[10px] text-[var(--ink-muted)]">{lead.companyName}</div>}
              </td>
              <td>
                <div className="text-[var(--ink)]">{lead.contactName || '—'}</div>
                <div className="font-mono text-[10px] text-[var(--ink-muted)]">{lead.contactPhone || lead.contactEmail || '—'}</div>
              </td>
              <td>
                <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${lead.isRecurring ? 'bg-[var(--primary-subtle)] text-[var(--primary-ink,var(--primary))]' : 'bg-[var(--surface-muted)] text-[var(--ink-muted)]'}`}>
                  {lead.isRecurring ? 'Recurring' : 'Standard'}
                </span>
              </td>
              <td className="text-[var(--ink-muted)]">{lead.ownerName || 'Unassigned'}</td>
              <td className="font-mono text-[11px] text-[var(--ink-muted)] whitespace-nowrap">{formatDate(lead.archivedAt)}</td>
              <td className="crm-excel-sticky-actions text-right">
                <button type="button" onClick={() => deleteLead(lead)} className="inline-flex min-h-7 items-center gap-1 rounded border border-[var(--danger-border)] px-2 text-[10px] font-semibold text-[var(--danger)] hover:bg-[var(--danger-bg)] cursor-pointer">
                  <Trash2 size={12} aria-hidden="true" />Delete permanently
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
