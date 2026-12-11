import { useState } from 'react';
import { Archive, Trash2, Search } from 'lucide-react';
import { RecordPagination } from './RecordPagination.jsx';
import { formatDate } from '../utils/crmHelpers.js';

export function ArchivedLeadsPanel({ page, search, onSearch, onDeleteLead }) {
  const [deleteError, setDeleteError] = useState('');
  const deleteLead = async lead => {
    const confirmed = window.confirm(
      `Permanently delete “${lead.title}”? This removes the lead’s recurring history, linked tasks, notes, and activities. Linked deals remain in the pipeline without a lead link. This cannot be undone.`
    );
    if (!confirmed) return;
    setDeleteError('');
    try {
      await onDeleteLead(lead.id);
      page.retry();
    } catch (error) {
      setDeleteError(error.message || 'Could not delete this archived lead.');
    }
  };

  if (page.loading) return <p className="rounded-xl border border-[#E3E6EA] bg-white p-6 text-sm text-[#5B6472]">Loading archived leads…</p>;
  if (page.error) return <p role="alert" className="rounded-xl border border-[#F4C4C1] bg-white p-6 text-sm text-[#922D27]">Could not load archived leads: {page.error}</p>;

  return <section aria-label="Archived leads" className="flex min-h-0 flex-1 flex-col">
    <div className="flex min-h-[52px] shrink-0 flex-wrap items-center gap-2 border-b border-[#E3E6EA] py-2">
      <label className="relative min-w-[190px] flex-1"><span className="sr-only">Search archived leads</span><Search className="absolute left-3 top-2.5 h-4 w-4 text-[#5B6472]" aria-hidden="true" />
        <input type="search" value={search} onChange={event => onSearch(event.target.value)} placeholder="Search name, contact or company" className="min-h-9 w-full rounded-md border border-[#E3E6EA] bg-white py-1.5 pl-9 pr-3 text-xs text-[#12161C] placeholder-[#8A929E] focus:border-[#1D4E63] focus:outline-none" />
      </label>
      <span className="text-[11px] text-[#5B6472]">{page.total.toLocaleString()} archived</span>
    </div>
    {deleteError && <p role="alert" className="rounded-lg border border-[#F4C4C1] bg-white p-3 text-sm text-[#922D27]">{deleteError}</p>}
    <p className="flex shrink-0 items-center gap-1.5 py-2 text-[10px] text-[#5B6472]"><Archive size={13} aria-hidden="true" />Archived leads are hidden from active work. Permanent deletion is available to admins.</p>
    {!page.items.length ? (
      <div className="px-4 py-12 text-center text-sm text-[#5B6472] bg-transparent">
        {search ? 'No archived leads match your search.' : 'No archived leads.'}
      </div>
    ) : (
    <>
    <div className="min-h-0 flex-1 overflow-auto border-x border-t border-[#E3E6EA] bg-white">
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead className="sticky top-0 z-10 border-b border-[#E3E6EA] bg-[#F6F7F8] text-[10px] uppercase text-[#5B6472]">
          <tr><th className="px-3 py-2.5">Lead name</th><th className="px-3 py-2.5">Owner</th><th className="px-3 py-2.5">Date archived</th><th className="px-3 py-2.5 text-right">Action</th></tr>
        </thead>
        <tbody className="divide-y divide-[#E3E6EA]">
          {page.items.map(lead => <tr key={lead.id}>
            <td className="px-3 py-2.5 font-semibold">{lead.title}{lead.isRecurring && <span className="ml-2 rounded bg-[#EFF6F9] px-1.5 py-0.5 text-[10px] text-[#1D4E63]">Recurring</span>}</td>
            <td className="px-3 py-2.5 text-[#5B6472]">{lead.ownerName || 'Unassigned'}</td>
            <td className="px-3 py-2.5 text-[#5B6472]">{formatDate(lead.archivedAt)}</td>
            <td className="px-3 py-2 text-right"><button type="button" onClick={() => deleteLead(lead)} className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-[#F4C4C1] px-2.5 text-[11px] font-semibold text-[#922D27] hover:bg-[#FDF2F1]"><Trash2 size={13} aria-hidden="true" />Delete permanently</button></td>
          </tr>)}
        </tbody>
      </table>
    </div>
    <div className="shrink-0 border-x border-b border-[#E3E6EA] bg-white px-3"><RecordPagination page={page} label="archived leads" /></div>
    </>
    )}
  </section>;
}
