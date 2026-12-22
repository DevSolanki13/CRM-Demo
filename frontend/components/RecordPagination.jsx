import { Skeleton } from './skeletons/primitives.jsx';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export function RecordPagination({ page, label = 'records', retryLabel = 'Retry' }) {
  if (!page.loading && !page.error && page.total <= page.items.length && page.number === 1) {
    return null;
  }

  return <nav aria-label={`${label} pagination`} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-[11px] text-[var(--ink-muted)]">
    <div aria-live="polite" role="status">
      {page.loading ? <Skeleton className="h-3.5 w-36" /> : page.error ? `Could not load ${label}` : `${page.items.length} of ${page.total.toLocaleString()} ${label} · Page ${page.number}`}
    </div>
    {page.error && <div role="alert" className="flex items-center gap-2 text-[var(--danger)]">
      <span>{page.error} Check your connection and retry.</span>
      <button type="button" onClick={page.retry} className="font-semibold underline underline-offset-2">{retryLabel}</button>
    </div>}
    <div className="flex items-center gap-1.5">
      <button type="button" aria-label={`Previous ${label} page`} onClick={page.previous}
        disabled={page.loading || page.refreshing || page.number === 1}
        className="flex min-h-7 items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px] font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:cursor-default disabled:opacity-40 cursor-pointer">
        <ChevronLeft aria-hidden="true" size={13} />Prev
      </button>
      <button type="button" aria-label={`Next ${label} page`} onClick={page.next}
        disabled={page.loading || page.refreshing || !page.nextCursor}
        className="flex min-h-7 items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px] font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:cursor-default disabled:opacity-40 cursor-pointer">
        Next<ChevronRight aria-hidden="true" size={13} />
      </button>
    </div>
  </nav>;
}
