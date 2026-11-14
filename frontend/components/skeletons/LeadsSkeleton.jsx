import { Skeleton, SkeletonText, SkeletonTableRow, SkeletonStatus } from './primitives.jsx';
export function LeadsSkeleton({ recurring = false, archived = false }) {
  const columns = archived ? 4 : recurring ? 9 : 8;
  const headings = archived
    ? ['Lead name', 'Owner', 'Date archived', 'Action']
    : recurring
      ? ['Lead name', 'Email / phone', 'Status', 'Assigned employee', 'Recurrence date', 'Next recurrence', 'Next follow-up', 'Last contacted', 'Actions']
      : ['', 'Lead name', 'Stage', 'Contact', 'Lead source', 'Lead owner', 'Last activity', ''];

  return <SkeletonStatus label="Leads" className="flex min-h-full flex-col bg-[var(--canvas)] px-3 py-3 text-[var(--ink)] md:px-6 md:py-4">
    <div className="flex min-h-10 shrink-0 items-center justify-between gap-3 pb-2">
      <div className="flex items-baseline gap-2"><Skeleton className="h-4 w-20" /><Skeleton className="h-3 w-24" /></div>
      <Skeleton className="h-8 w-24" />
    </div>
    <div className="flex min-h-9 shrink-0 items-center gap-5 border-b border-[var(--border)]">
      {['w-24', 'w-20', 'w-16'].map((width, index) => <div key={index} className="relative flex h-9 items-center">
        <Skeleton className={`h-3 ${width}`} />
        {index === 0 && <Skeleton className="absolute inset-x-0 -bottom-px h-0.5 rounded-none" />}
      </div>)}
    </div>
    <div className="flex min-h-[52px] shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border)] py-2">
      <Skeleton className="h-9 min-w-[190px] flex-1" />
      {!archived && <>{[1, 2, 3].slice(0, recurring ? 3 : 4).map(index => <Skeleton key={index} className="h-9 w-28" />)}
        {!recurring && <Skeleton className="h-8 w-24" />}
      </>}
    </div>
    {!archived && <div className="min-h-0 flex-1 divide-y divide-[var(--border-subtle)] overflow-hidden border-x border-t border-[var(--border)] bg-[var(--surface)] md:hidden">
      {Array.from({ length: 7 }, (_, index) => <div key={index} className="flex min-h-[68px] items-center justify-between gap-4 px-3 py-3">
        <div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-3.5 w-48 max-w-full" /><SkeletonText className="w-32 max-w-full" /></div>
        <div className="flex shrink-0 items-center gap-3"><Skeleton className="h-5 w-20" /><Skeleton className="h-5 w-5 rounded-full" /></div>
      </div>)}
    </div>}
    <div className={`min-h-0 flex-1 overflow-hidden border-x border-t border-[var(--border)] bg-[var(--surface)] ${archived ? '' : 'hidden md:block'}`}>
      <div className="overflow-auto">
        <table className="w-full min-w-[760px] text-left"><thead className="sticky top-0 z-10 bg-[var(--surface-muted)]"><tr>{headings.map((name, index) => <th key={index} className="h-[34px] px-3 py-2.5">{name && <Skeleton className={`h-2.5 ${index === 1 ? 'w-24' : 'w-16'}`} />}</th>)}</tr></thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">{Array.from({ length: 9 }, (_, index) => <SkeletonTableRow key={index} columns={columns} />)}</tbody>
        </table>
      </div>
    </div>
    <div className="flex shrink-0 items-center justify-between border-x border-b border-[var(--border)] bg-[var(--surface)] px-3 py-3">
      <SkeletonText className="w-36" /><Skeleton className="h-8 w-40" />
    </div>
  </SkeletonStatus>;
}

