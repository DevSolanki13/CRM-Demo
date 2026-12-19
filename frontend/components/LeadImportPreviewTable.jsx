import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, GripVertical, RotateCcw, Settings2 } from 'lucide-react';
import { getWorkspaceAccountId } from '../api/crmClient.js';

const statusStyles = {
  ready: ['Ready', 'bg-[var(--primary-subtle)] text-[var(--primary)]'],
  imported: ['Imported', 'bg-[#EDF7F0] text-[var(--success)]'],
  'duplicate-workbook': ['Duplicate in workbook', 'bg-[var(--warning-bg)] text-[#805500]'],
  'already-exists-recurring': ['Already recurring', 'bg-[var(--warning-bg)] text-[#805500]'],
  'already-exists-non-recurring': ['Already exists', 'bg-[var(--warning-bg)] text-[#805500]'],
  'owner-required': ['Owner required', 'bg-[var(--danger-bg)] text-[var(--danger)]'],
  'owner-unmatched': ['Owner account not found', 'bg-[var(--danger-bg)] text-[var(--danger)]'],
  'stage-unmatched': ['Stage not found', 'bg-[var(--danger-bg)] text-[var(--danger)]'],
  'default-owner-unavailable': ['Apruv default unavailable', 'bg-[var(--danger-bg)] text-[var(--danger)]'],
  invalid: ['Invalid or empty', 'bg-[var(--canvas)] text-[var(--ink-muted)]'],
  failed: ['Failed', 'bg-[var(--danger-bg)] text-[var(--danger)]'],
};

function createDefaultLayout(columnIds) {
  return { order: columnIds, visible: columnIds };
}

function loadLayout(storageKey, columnIds) {
  const defaultLayout = createDefaultLayout(columnIds);
  if (typeof window === 'undefined') return { ...defaultLayout, warning: '' };
  try {
    const saved = window.localStorage.getItem(storageKey);
    if (!saved) return { ...defaultLayout, warning: '' };
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed.order) || !Array.isArray(parsed.visible)) {
      return { ...defaultLayout, warning: 'Saved column preferences were invalid; using the default layout.' };
    }
    const savedOrder = parsed.order.filter(id => columnIds.includes(id));
    const order = [...savedOrder, ...columnIds.filter(id => !savedOrder.includes(id))];
    const savedVisible = new Set(parsed.visible);
    const visible = columnIds.filter(id =>
      !savedOrder.includes(id) || savedVisible.has(id));
    if (!visible.length && columnIds.length) visible.push(columnIds[0]);
    return { order, visible, warning: '' };
  } catch {
    return { ...defaultLayout, warning: 'Could not load saved column preferences; using the default layout.' };
  }
}

export function LeadImportPreviewTable({ importType, rows, result, previewLimit = 250 }) {
  const customFieldNames = [...new Set(rows.flatMap(row => Object.keys(row.customFields || {})))];
  const storageKey = `crm.leadImportPreview.columns.v1.${importType}.${getWorkspaceAccountId() || 'workspace'}`;
  const columns = useMemo(() => [
    { id: 'rowNumber', label: 'Row', value: row => row.rowNumber },
    { id: 'contactName', label: 'Contact', value: row => row.contactName || row.companyName || '—' },
    { id: 'companyName', label: 'Company', value: row => row.companyName || '—' },
    { id: 'ownerName', label: 'Assigned to', value: row => row.ownerName || '—' },
    { id: 'contactEmail', label: 'Email', value: row => row.contactEmail || '—' },
    { id: 'contactPhone', label: 'Phone', value: row => row.contactPhone || '—' },
    { id: 'alternatePhone', label: 'Alternate phone', value: row => row.alternatePhone || '—' },
    { id: 'productName', label: 'Product', value: row => row.productName || '—' },
    ...(importType === 'recurring' ? [
      { id: 'recurrenceDate', label: 'Recurrence start', value: row => row.recurrenceDate || 'System default' },
      { id: 'recurrenceFrequency', label: 'Recurring on', value: row => row.recurrenceFrequency || 'System default' },
      { id: 'recurrenceInterval', label: 'Repeat every', value: row => row.recurrenceInterval || 'System default' },
    ] : [
      { id: 'stageName', label: 'Stage', value: row => row.stageName || 'New Lead' },
    ]),
    ...customFieldNames.map(name => ({
      id: `custom:${name}`,
      label: name,
      value: row => row.customFields?.[name] || '—',
    })),
    {
      id: 'status',
      label: 'Status',
      value: row => {
        let status = row.status;
        if (row.validationIssue === 'owner-required') status = 'owner-required';
        if (row.validationIssue === 'owner-unmatched') status = 'owner-unmatched';
        if (row.validationIssue === 'stage-unmatched') status = 'stage-unmatched';
        if (row.validationIssue === 'default-owner-unavailable') status = 'default-owner-unavailable';
        if (result && status === 'ready') {
          status = result.stats.failedRecords > 0 ? 'failed' : 'imported';
        }
        if (status === 'already-exists') {
          status = importType === 'recurring' ? 'already-exists-recurring' : 'already-exists-non-recurring';
        }
        const [label, className] = statusStyles[status] || statusStyles.invalid;
        return <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${className}`}>{label}</span>;
      },
    },
  ], [customFieldNames.join('\u0000'), importType, result]);
  const columnIds = columns.map(column => column.id);
  const [layoutState, setLayoutState] = useState(() => loadLayout(storageKey, columnIds));
  const [loadedStorageKey, setLoadedStorageKey] = useState(storageKey);
  const [menuOpen, setMenuOpen] = useState(false);
  const [preferenceWarning, setPreferenceWarning] = useState(layoutState.warning);
  const draggedColumn = useRef(null);

  useEffect(() => {
    if (loadedStorageKey === storageKey) return;
    const savedLayout = loadLayout(storageKey, columnIds);
    setLayoutState(savedLayout);
    setPreferenceWarning(savedLayout.warning);
    setLoadedStorageKey(storageKey);
  }, [storageKey, loadedStorageKey, columnIds.join('\u0000')]);

  useEffect(() => {
    setLayoutState(current => {
      const savedOrder = current.order.filter(id => columnIds.includes(id));
      const order = [...savedOrder, ...columnIds.filter(id => !savedOrder.includes(id))];
      const savedVisible = new Set(current.visible);
      const visible = columnIds.filter(id => !savedOrder.includes(id) || savedVisible.has(id));
      if (!visible.length && columnIds.length) visible.push(columnIds[0]);
      return { order, visible };
    });
  }, [columns, columnIds.join('\u0000')]);

  useEffect(() => {
    if (loadedStorageKey !== storageKey) return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify({
        order: layoutState.order,
        visible: layoutState.visible,
      }));
      setPreferenceWarning('');
    } catch {
      setPreferenceWarning('Could not save column preferences in this browser.');
    }
  }, [layoutState, storageKey, loadedStorageKey]);

  const orderedColumns = layoutState.order
    .map(id => columns.find(column => column.id === id))
    .filter(Boolean);
  const visibleColumns = orderedColumns.filter(column => layoutState.visible.includes(column.id));

  const moveColumn = (sourceId, targetId) => {
    setLayoutState(current => {
      const order = [...current.order];
      const sourceIndex = order.indexOf(sourceId);
      const targetIndex = order.indexOf(targetId);
      if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) return current;
      order.splice(sourceIndex, 1);
      order.splice(targetIndex, 0, sourceId);
      return { ...current, order };
    });
  };

  const moveBy = (columnId, direction) => {
    const index = layoutState.order.indexOf(columnId);
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= layoutState.order.length) return;
    moveColumn(columnId, layoutState.order[targetIndex]);
  };

  const toggleColumn = columnId => {
    setLayoutState(current => {
      const visible = new Set(current.visible);
      if (visible.has(columnId) && visible.size === 1) return current;
      if (visible.has(columnId)) visible.delete(columnId);
      else visible.add(columnId);
      return { ...current, visible: current.order.filter(id => visible.has(id)) };
    });
  };

  const resetLayout = () => {
    setLayoutState(createDefaultLayout(columnIds));
  };

  const displayedRows = rows.slice(0, previewLimit);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] text-[var(--ink-muted)]">Drag column headers or use the controls to reorder and show or hide columns. Your layout is saved for this account.</p>
        <div className="relative shrink-0">
          <button type="button" aria-expanded={menuOpen} aria-haspopup="dialog"
            onClick={() => setMenuOpen(open => !open)}
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-semibold text-[var(--primary)] hover:bg-[var(--primary-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--primary)]">
            <Settings2 size={14} aria-hidden="true" />
            Columns
          </button>
          {menuOpen && (
            <div role="dialog" aria-label="Customize preview columns"
              className="absolute right-0 z-30 mt-2 w-72 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-[0_8px_24px_rgba(18,22,28,0.16)]">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-[var(--ink)]">Customize columns</h4>
                <button type="button" onClick={resetLayout}
                  className="inline-flex items-center gap-1 rounded px-2 py-1 text-[10px] font-semibold text-[var(--primary)] hover:bg-[var(--primary-subtle)]">
                  <RotateCcw size={12} aria-hidden="true" />Reset
                </button>
              </div>
              <p className="mt-1 text-[10px] text-[var(--ink-muted)]">Use arrows to set the order. Uncheck a column to hide it.</p>
              <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                {orderedColumns.map((column, index) => (
                  <li key={column.id} className="flex items-center gap-1 rounded-md px-1 py-1 hover:bg-[var(--canvas)]">
                    <label className="flex min-w-0 flex-1 items-center gap-2 text-xs text-[var(--ink)]">
                      <input type="checkbox" checked={layoutState.visible.includes(column.id)}
                        onChange={() => toggleColumn(column.id)}
                        disabled={layoutState.visible.length === 1 && layoutState.visible.includes(column.id)}
                        aria-label={`Show ${column.label} column`} />
                      <span className="truncate">{column.label}</span>
                    </label>
                    <button type="button" onClick={() => moveBy(column.id, -1)} disabled={index === 0}
                      aria-label={`Move ${column.label} column earlier`}
                      className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--surface)] disabled:opacity-30">
                      <ChevronUp size={13} aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => moveBy(column.id, 1)} disabled={index === orderedColumns.length - 1}
                      aria-label={`Move ${column.label} column later`}
                      className="rounded p-1 text-[var(--ink-muted)] hover:bg-[var(--surface)] disabled:opacity-30">
                      <ChevronDown size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      {preferenceWarning && <p role="status" className="text-[10px] text-[#805500]">{preferenceWarning}</p>}
      <div className="overflow-hidden rounded-xl border border-[var(--border)]">
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-left text-xs" style={{ minWidth: `${Math.max(520, visibleColumns.length * 120)}px` }}>
            <thead className="sticky top-0 bg-[var(--canvas)] text-[10px] uppercase tracking-wide text-[var(--ink-muted)]">
              <tr>
                {visibleColumns.map(column => (
                  <th key={column.id} scope="col" draggable
                    onDragStart={event => {
                      draggedColumn.current = column.id;
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('text/plain', column.id);
                    }}
                    onDragOver={event => event.preventDefault()}
                    onDrop={event => {
                      event.preventDefault();
                      const sourceId = draggedColumn.current || event.dataTransfer.getData('text/plain');
                      moveColumn(sourceId, column.id);
                      draggedColumn.current = null;
                    }}
                    onDragEnd={() => { draggedColumn.current = null; }}
                    title="Drag to reorder this column"
                    className="cursor-grab select-none px-3 py-2.5 active:cursor-grabbing">
                    <span className="inline-flex items-center gap-1.5">
                      <GripVertical size={12} aria-hidden="true" />
                      {column.label}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {displayedRows.map(row => (
                <tr key={row.rowNumber} className="bg-[var(--surface)]">
                  {visibleColumns.map(column => {
                    const value = column.value(row);
                    return (
                      <td key={column.id} title={typeof value === 'string' ? value : undefined}
                        className="max-w-[240px] truncate px-3 py-2 text-[var(--ink-muted)]">
                        {value}
                      </td>
                    );
                  })}
                </tr>
              ))}
              {!displayedRows.length && (
                <tr><td colSpan={Math.max(visibleColumns.length, 1)} className="px-3 py-6 text-center text-[var(--ink-muted)]">No lead rows found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {rows.length > previewLimit && (
          <p className="border-t border-[var(--border)] bg-[var(--canvas)] px-3 py-2 text-[10px] text-[var(--ink-muted)]">
            Showing the first {previewLimit} rows; counts include every row in the workbook.
          </p>
        )}
      </div>
    </div>
  );
}
