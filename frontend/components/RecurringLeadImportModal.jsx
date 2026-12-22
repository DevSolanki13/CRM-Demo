import { Skeleton, SkeletonStatus } from './skeletons/primitives.jsx';
import { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { previewRecurringLeadImport } from '../api/crmClient.js';
import { parseRecurringLeadWorkbook } from '../utils/recurringLeadWorkbook.js';
import { downloadLeadImportTemplate, formatLeadImportError } from '../utils/leadWorkbook.js';
import { LeadImportPreviewTable } from './LeadImportPreviewTable.jsx';
import { StepProgress } from './StepProgress.jsx';
import { LeadScheduleFields } from './LeadScheduleFields.jsx';
import { getDefaultLeadRecurrenceDate } from '../../shared/leadRecurrence.js';

function Summary({ stats, completed }) {
  const values = completed
    ? [
        ['Total rows', stats.totalRows],
        ['Imported', stats.successfullyImported],
        ['Duplicate rows', stats.duplicateEntriesInWorkbook],
        ['Already recurring', stats.alreadyExisting],
        ['Invalid or empty', stats.invalidRows],
        ...(stats.unmatchedOwnerRows ? [['Owner account not found', stats.unmatchedOwnerRows]] : []),
        ...(stats.defaultOwnerUnavailableRows ? [['Apruv unavailable', stats.defaultOwnerUnavailableRows]] : []),
        ['Failed', stats.failedRecords],
      ]
    : [
        ['Total rows', stats.totalRows],
        ['Ready to import', stats.readyToImport],
        ['Duplicate rows', stats.duplicateEntriesInWorkbook],
        ['Already recurring', stats.alreadyExisting],
        ['Invalid or empty', stats.invalidRows],
        ...(stats.unmatchedOwnerRows ? [['Owner account not found', stats.unmatchedOwnerRows]] : []),
        ...(stats.defaultOwnerUnavailableRows ? [['Apruv unavailable', stats.defaultOwnerUnavailableRows]] : []),
      ];

  return (
    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 rounded-xl bg-[var(--canvas)] p-4">
      {values.map(([label, value]) => (
        <div key={label}>
          <dt className="text-[10px] font-semibold text-[var(--ink-muted)]">{label}</dt>
          <dd className="mt-0.5 text-sm font-bold tabular-nums text-[var(--ink)]">
            {Number(value || 0).toLocaleString()}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function RecurringLeadImportModal({ isOpen, onClose, onImport, onImported, users = [] }) {
  const inputRef = useRef(null);
  const dialogRef = useRef(null);
  const busyRef = useRef(false);
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState([]);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [isReading, setIsReading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isDownloadingTemplate, setIsDownloadingTemplate] = useState(false);
  const [schedule, setSchedule] = useState({ recurrenceDate: getDefaultLeadRecurrenceDate(), recurrenceFrequency: 'monthly', recurrenceInterval: 1, recurrenceDays: [] });
  const apruvOwner = users.find(user => user.active !== false &&
    user.role === 'Admin' && user.name?.trim().toLowerCase() === 'apruv');
  const rowsNeedDefaultOwner = (preview?.rows || rows).some(row =>
    (!row.status || row.status === 'ready' || row.validationIssue === 'default-owner-unavailable') &&
    !row.ownerName?.trim());

  const busy = isReading || isImporting || isDownloadingTemplate;
  busyRef.current = busy;

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousFocus = document.activeElement;
    const focusable = () => [...(dialogRef.current?.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
    ) || [])];
    focusable()[0]?.focus();
    const handleKeyDown = event => {
      if (event.key === 'Escape' && !busyRef.current) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const elements = focusable();
      if (!elements.length) return;
      if (event.shiftKey && document.activeElement === elements[0]) {
        event.preventDefault();
        elements.at(-1).focus();
      } else if (!event.shiftKey && document.activeElement === elements.at(-1)) {
        event.preventDefault();
        elements[0].focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currentStep = result ? 2 : preview ? 1 : 0;

  const stats = result?.stats || preview?.stats;

  const reset = () => {
    setFileName('');
    setRows([]);
    setPreview(null);
    setResult(null);
    setError('');
    if (inputRef.current) inputRef.current.value = '';
  };

  const handleDownloadTemplate = async () => {
    setError('');
    setIsDownloadingTemplate(true);
    try {
      await downloadLeadImportTemplate('recurring');
    } catch (downloadError) {
      setError(formatLeadImportError(downloadError, 'Could not download the workbook template.'));
    } finally {
      setIsDownloadingTemplate(false);
    }
  };

  const handleFile = async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFileName(file.name);
    setPreview(null);
    setResult(null);
    setRows([]);
    setError('');
    setIsReading(true);
    try {
      const importedRows = await parseRecurringLeadWorkbook(file);
      setRows(importedRows);
      const previewResult = await previewRecurringLeadImport(importedRows);
      setPreview({
        ...previewResult,
        rows: previewResult.rows.map((row, index) => ({
          ...row,
          rowNumber: importedRows[index]?.rowNumber || row.rowNumber,
        })),
      });
    } catch (readError) {
      setError(formatLeadImportError(readError, 'Could not read this workbook.'));
    } finally {
      setIsReading(false);
    }
  };

  const handleImport = async () => {
    if (!rows.length || !onImport) return;
    setError('');
    setIsImporting(true);
    try {
      if (rowsNeedDefaultOwner && !apruvOwner) throw new Error('Add an assignee to every row or activate Apruv as the default owner.');
      if (!schedule.recurrenceDate || !Number.isInteger(Number(schedule.recurrenceInterval)) || Number(schedule.recurrenceInterval) < 1) throw new Error('Choose a start date and a positive repeat interval.');
      if (schedule.recurrenceFrequency === 'monthly_dates' && !schedule.recurrenceDays.length) throw new Error('Choose at least one day of the month.');
      const imported = await onImport(rows, { startDate: schedule.recurrenceDate, frequency: schedule.recurrenceFrequency,
        interval: Number(schedule.recurrenceInterval), days: schedule.recurrenceDays, ownerId: apruvOwner?.id });
      setResult(imported);
      onImported?.(imported);
    } catch (importError) {
      if (importError.stats) {
        const rows = (preview?.rows || []).map(row => row.status === 'ready'
          ? { ...row, status: 'failed' }
          : row);
        setResult({ rows, stats: importError.stats });
      }
      setError(formatLeadImportError(importError, 'Import failed. No lead changes were made.'));
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-5"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="recurring-import-title"
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] shadow-[0_8px_24px_rgba(18,22,28,0.16)]"
      >
        <header className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-subtle)] text-[var(--primary)]">
              <FileSpreadsheet size={18} aria-hidden="true" />
            </span>
            <div>
              <h2 id="recurring-import-title" className="text-sm font-bold">Import recurring leads</h2>
              <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">Add recurring customer records from a workbook.</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close import dialog"
            onClick={onClose}
            disabled={busy}
            className="rounded-lg p-2 text-[var(--ink-muted)] hover:bg-[var(--canvas)] hover:text-[var(--ink)] focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:opacity-40"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </header>

        <StepProgress steps={['Schedule & Upload', 'Preview', 'Results']} currentStep={currentStep} />

        <div key={currentStep} className="crm-step-enter space-y-4 overflow-y-auto p-5">
          {!result && <fieldset disabled={busy} className="space-y-3">
            <LeadScheduleFields value={schedule} onChange={setSchedule} />
            <div className="block text-sm font-semibold">Default assignee
              <p className="mt-1 rounded-lg border border-[var(--border)] bg-[var(--canvas)] p-2.5 font-normal">
                {apruvOwner ? `${apruvOwner.name} (Admin)` : 'Apruv account unavailable'}
              </p>
              <p className="mt-1 text-[11px] font-normal text-[var(--ink-muted)]">
                Apruv is assigned when no workbook assignee is provided. A listed full name or unique first name overrides the default; unmatched or ambiguous names cannot be imported.
              </p>
            </div>
            {!apruvOwner && rowsNeedDefaultOwner && <p role="alert" className="text-xs font-medium text-[var(--danger)]">
              Add an assignee to every row or activate Apruv as the default owner.
            </p>}
          </fieldset>}
          <div className="flex flex-col gap-3 rounded-xl border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-semibold">Workbook</p>
              <p className="mt-1 text-[11px] text-[var(--ink-muted)]">
                Use Company Name as the required column. Standard headers are matched regardless of capitalization; extra columns are saved as custom lead fields.
              </p>
              {fileName && <p className="mt-1 truncate text-[11px] font-medium text-[var(--primary)]">{fileName}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-subtle)] focus-within:outline-2 focus-within:outline-[var(--primary)]">
                <Upload size={14} aria-hidden="true" />
                Choose file
                <input ref={inputRef} type="file" accept=".xlsx,.xls" aria-label="Choose an Excel workbook"
                  onChange={handleFile} disabled={busy} className="sr-only" />
              </label>
              <button type="button" onClick={handleDownloadTemplate} disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-subtle)] disabled:opacity-50">
                <Download size={14} aria-hidden="true" />
                {isDownloadingTemplate ? 'Preparing…' : 'Download template'}
              </button>
              {isReading && <SkeletonStatus label="workbook"><Skeleton className="h-4 w-16" /></SkeletonStatus>}
            </div>
          </div>

          {error && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] p-3 text-xs font-medium text-[var(--danger)]">
              <AlertCircle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </p>
          )}

          {stats && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-xs font-bold">{result ? 'Import results' : 'Preview'}</h3>
                {result && result.stats.successfullyImported > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--success)]">
                    <CheckCircle2 size={14} aria-hidden="true" />Saved to recurring leads
                  </span>
                )}
              </div>
              <Summary stats={stats} completed={Boolean(result)} />
              {stats.skippedDuplicates > 0 && (
                <p className="text-[11px] text-[var(--ink-muted)]">
                  {stats.skippedDuplicates.toLocaleString()} duplicate row(s) will be skipped.
                </p>
              )}
              {stats.unmatchedOwnerRows > 0 && (
                <p role="status" className="text-[11px] text-[var(--danger)]">
                  Owner names must match one active CRM account. Use a full name or unique first name, then correct the workbook before importing.
                </p>
              )}
              {stats.defaultOwnerUnavailableRows > 0 && (
                <p role="alert" className="text-[11px] text-[var(--danger)]">
                  Rows without a listed owner need Apruv active as the default owner.
                </p>
              )}
              <LeadImportPreviewTable importType="recurring"
                rows={result?.rows || preview?.rows || []} result={result} />
            </div>
          )}
        </div>

        <footer className="flex flex-col-reverse gap-2 border-t border-[var(--border)] bg-[var(--canvas)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[10px] text-[var(--ink-muted)]">
            Leads start on {schedule.recurrenceDate}. Optional workbook columns are saved with each lead.
          </p>
          <div className="flex shrink-0 justify-end gap-2">
            {result ? (
              <button
                type="button"
                onClick={reset}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]"
              >
                Import another workbook
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--border-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--primary)] disabled:opacity-40"
              >
                Cancel
              </button>
            )}
            {!result && (
              <button
                type="button"
                onClick={handleImport}
                disabled={busy || !preview?.stats.readyToImport || !onImport || (rowsNeedDefaultOwner && !apruvOwner)}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isImporting && <Skeleton className="h-3.5 w-3.5" />}
                Import {preview?.stats.readyToImport?.toLocaleString() || 0}
              </button>
            )}
            {result && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg bg-[var(--primary)] px-3 py-2 text-xs font-bold text-white hover:bg-[var(--primary-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
              >
                Done
              </button>
            )}
          </div>
        </footer>
      </section>
    </div>
  );
}
