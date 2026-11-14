import { TimelineSkeleton } from './skeletons/TimelineSkeleton.jsx';
import { Skeleton, SkeletonStatus } from './skeletons/primitives.jsx';
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { fetchLeadRecurrence, updateLeadRecurrence, controlLeadRecurrence } from '../api/crmClient.js';
import { CYCLE_OUTCOMES, CLOSED_CYCLE_STATUSES, recurrenceLabel, shiftDate } from '../../shared/leadRecurrence.js';
import { getLocalDateInputValue, formatDate } from '../utils/crmHelpers.js';

const fieldClass = 'mt-1 w-full rounded-lg border border-[#E3E6EA] bg-white px-3 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-[#1D4E63]';
const outcomeOptions = [
  ['attempted', 'Tried to contact', 'You reached out but have not spoken yet.'],
  ['awaiting', 'Waiting for a decision', 'You spoke, and the customer has not decided yet.'],
  ['confirmed', 'Plans to buy', 'The customer expects to buy. This cycle stays open.'],
  ['postponed', 'Purchase date changed', 'The customer expects to buy later. Set the new date.'],
  ['purchased', 'Purchase received', 'The customer bought. Link the won deal to close this cycle.'],
  ['not_buying', 'Not buying this cycle', 'The customer will not buy this time. The next cycle will be scheduled.'],
];

export function RecurringCycleDialog({ lead, currentUser, onClose, onChanged }) {
  const dialog = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState('attempted');
  const [note, setNote] = useState('');
  const [nextActionDate, setNextActionDate] = useState(shiftDate(getLocalDateInputValue(), 1));
  const [expectedDate, setExpectedDate] = useState('');
  const [dealId, setDealId] = useState('');
  const [reason, setReason] = useState('');
  const [reload, setReload] = useState(0);
  useEffect(() => {
    dialog.current.showModal();
    const element = dialog.current;
    return () => element.close();
  }, []);
  useEffect(() => {
    let ignore = false;
    setError('');
    fetchLeadRecurrence(lead.id).then(result => { if (!ignore) { setData(result); setExpectedDate(result.current?.expectedDate || ''); } })
      .catch(err => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, [lead.id, reload]);
  const closed = CLOSED_CYCLE_STATUSES.includes(outcome);
  const save = async event => {
    event.preventDefault();
    if (busy || !data?.current) return;
    if (outcome === 'postponed' && expectedDate === data.current.expectedDate) {
      setError('Choose a new expected purchase date to record a postponement.');
      return;
    }
    if (outcome === 'postponed' && nextActionDate > expectedDate) {
      setError('Set the follow-up date on or before the new purchase date.');
      return;
    }
    setBusy(true); setError('');
    try {
      await updateLeadRecurrence(lead.id, { cycleId: data.current.id, expectedReviewedAt: data.current.reviewedAt,
        outcome, note, nextActionDate: closed ? null : nextActionDate,
        expectedDate: outcome === 'postponed' ? expectedDate : null, dealId: dealId || null });
      await onChanged(); onClose();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const control = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await controlLeadRecurrence(lead.id, { paused: !data.lead.recurrencePaused, reason });
      await onChanged(); onClose();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  return <dialog ref={dialog} aria-labelledby="recurrence-dialog-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    className="m-auto max-h-[90dvh] w-[min(960px,94vw)] overflow-y-auto rounded-2xl border border-[#E3E6EA] bg-white p-0 text-[#12161C] shadow-xl backdrop:bg-black/40">
    <header className="flex items-start justify-between gap-4 border-b border-[#E3E6EA] p-5">
      <div><h2 id="recurrence-dialog-title" className="text-lg font-bold">Update cycle — {lead.title}</h2>
        <p className="mt-1 text-sm text-[#5B6472]">{recurrenceLabel(lead)} · {lead.ownerName || 'Unassigned'}</p></div>
      <button type="button" disabled={busy} onClick={onClose} aria-label="Close cycle update" className="rounded-lg p-2 hover:bg-[#F6F7F8]"><X size={20} /></button>
    </header>
    <p className="px-5 pt-4 text-sm text-[#5B6472]">Use this after a customer check-in or contact attempt. Pick what happened, add a note, and set the next follow-up.</p>
    {error && <div role="alert" className="m-5 rounded-lg bg-[#FDF2F1] p-3 text-sm text-[#922D27]">{error} <button type="button" disabled={busy} onClick={() => setReload(value => value + 1)} className="underline">Reload cycle</button></div>}
    {!data ? <SkeletonStatus label="cycle history" className="grid gap-6 p-5 md:grid-cols-2"><div className="space-y-4"><Skeleton className="h-5 w-40" /><Skeleton className="h-10 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-10 w-full" /></div><TimelineSkeleton /></SkeletonStatus> : <div className="grid gap-6 p-5 md:grid-cols-2">
      <div className="space-y-4">
        <p className="text-sm">Expected purchase: <strong>{formatDate(data.current?.expectedDate || data.lead.nextRecurrenceDate)}</strong><br />
          Last monthly update: <strong>{formatDate(data.lead.lastRecurringReviewDate) || 'No update recorded'}</strong></p>
        {data.lead.recurrencePaused ? <p className="rounded-lg bg-[#FEF8EC] p-3 text-sm text-[#805500]">Schedule paused: {data.lead.recurrencePauseReason}. Existing overdue work is retained.</p>
          : data.current && <form onSubmit={save} className="space-y-4">
            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold">1. What happened?</legend>
              <p className="text-xs text-[#5B6472]">Choose the result that best matches your conversation.</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {outcomeOptions.map(([value, label, description]) => <label key={value}
                  className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors focus-within:outline-2 focus-within:outline-[#1D4E63] ${outcome === value ? 'border-[#1D4E63] bg-[#EFF6F9]' : 'border-[#E3E6EA] hover:bg-[#F6F7F8]'}`}>
                  <input className="mt-1 accent-[#1D4E63]" type="radio" name="cycle-outcome" value={value} checked={outcome === value} onChange={() => {
                    setOutcome(value);
                    if (value === 'postponed' && expectedDate === data.current.expectedDate) setExpectedDate('');
                  }} />
                  <span><strong className="block text-sm">{label}</strong><span className="mt-0.5 block text-xs leading-relaxed text-[#5B6472]">{description}</span></span>
                </label>)}
              </div>
            </fieldset>
            <label className="block text-sm font-medium">2. What should we remember?
              <textarea className={fieldClass} rows={3} minLength={5} maxLength={5000} required value={note} onChange={event => setNote(event.target.value)} placeholder="For example: Spoke with Maya; reviewing the quote with her team." />
              <span className="mt-1 block text-xs text-[#5B6472]">Add a short note about what the customer said or what you tried.</span>
            </label>
            {!closed && <fieldset className="space-y-3 rounded-lg border border-[#E3E6EA] p-3">
              <legend className="px-1 text-sm font-semibold">3. When should we follow up?</legend>
              <label className="block text-sm">Next follow-up date
                <input className={fieldClass} type="date" min={getLocalDateInputValue()} required value={nextActionDate} onChange={event => setNextActionDate(event.target.value)} />
              </label>
              {outcome === 'postponed' && <label className="block text-sm">New expected purchase date
                <input className={fieldClass} type="date" min={getLocalDateInputValue()} required value={expectedDate} onChange={event => setExpectedDate(event.target.value)} />
              </label>}
            </fieldset>}
            {['confirmed', 'purchased'].includes(outcome) && <label className="block text-sm font-medium">{outcome === 'purchased' ? 'Which won deal was purchased?' : 'Link a deal (optional)'}<select className={fieldClass} required={outcome === 'purchased'} value={dealId} onChange={event => setDealId(event.target.value)}>
              <option value="">{outcome === 'purchased' ? 'Choose the won deal' : 'No deal selected'}</option>{data.deals.filter(deal => outcome !== 'purchased' || deal.status === 'Won').map(deal => <option key={deal.id} value={deal.id}>{deal.title} — {deal.status}</option>)}
            </select><span className="mt-1 block text-xs text-[#5B6472]">Deals can be created from this lead’s details or the Pipeline.</span></label>}
            <p className="rounded-lg bg-[#EFF6F9] p-3 text-xs leading-relaxed text-[#1D4E63]">
              {outcome === 'purchased' || outcome === 'not_buying'
                ? 'This closes the current cycle and schedules the next one.'
                : outcome === 'postponed'
                  ? 'This changes the expected purchase date and schedules your follow-up.'
                  : 'This records this month’s review and schedules your follow-up.'}
            </p>
            <button type="submit" disabled={busy} className="min-h-10 rounded-lg bg-[#1D4E63] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy ? 'Saving…' : 'Save update'}</button>
          </form>}
        {['Admin', 'Manager'].includes(currentUser.role) && <details className="border-t border-[#E3E6EA] pt-4">
          <summary className="cursor-pointer text-sm font-semibold">Pause or resume reminders</summary>
          <fieldset className="mt-3 space-y-2">
            <p className="text-xs text-[#5B6472]">This changes the schedule only. It does not record a customer update.</p>
            <label className="block text-sm">Reason to {data.lead.recurrencePaused ? 'resume' : 'pause'}<input className={fieldClass} minLength={5} maxLength={1000} value={reason} onChange={event => setReason(event.target.value)} /></label>
            <button type="button" disabled={busy || reason.trim().length < 5} onClick={control} className="min-h-10 rounded-lg border border-[#E3E6EA] px-3 text-sm font-semibold disabled:opacity-50">{data.lead.recurrencePaused ? 'Resume reminders' : 'Pause reminders'}</button>
          </fieldset>
        </details>}
      </div>
      <div className="space-y-5 md:border-l md:border-[#E3E6EA] md:pl-5">
        <section><h3 className="text-sm font-bold">Recent updates</h3>{!data.activities.length && <p className="mt-2 text-sm text-[#5B6472]">No cycle updates yet.</p>}
          <ol className="mt-3 space-y-3">{data.activities.map(activity => <li key={activity.id} className="border-b border-[#E3E6EA] pb-3 text-sm">
            <p className="whitespace-pre-wrap">{activity.description}</p><p className="mt-1 text-xs text-[#5B6472]">{activity.authorName} · {formatDate(activity.timestamp?.slice(0, 10))}</p>
          </li>)}</ol>
        </section>
        <section><h3 className="text-sm font-bold">Purchase cycle history</h3><ol className="mt-3 space-y-2">{data.cycles.map(cycle => <li key={cycle.id} className="text-sm">
          <strong>{formatDate(cycle.expectedDate)}</strong> · {CYCLE_OUTCOMES[cycle.status] || 'Awaiting response'}
          {cycle.originalDate !== cycle.expectedDate && <span className="block text-xs text-[#5B6472]">Originally expected {formatDate(cycle.originalDate)}</span>}
        </li>)}</ol><p className="mt-3 text-xs text-[#5B6472]">Showing the latest 24 cycles and 30 updates. Full updates remain in the lead activity history.</p></section>
      </div>
    </div>}
  </dialog>;
}
