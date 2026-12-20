import React, { useEffect, useRef } from 'react';
import { LogOut, X } from 'lucide-react';
import { usePresence } from '../hooks/usePresence.js';

/**
 * Accessible, interruptible confirmation popover/dialog.
 * When anchorRect is provided, opens anchored near the trigger button.
 */
export function ConfirmDialog({
  isOpen,
  anchorRect = null,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  isSubmitting = false,
  onConfirm,
  onCancel,
}) {
  const isPopover = Boolean(anchorRect);
  const { mounted, entered } = usePresence(isOpen, isPopover ? 110 : 150);
  const cancelBtnRef = useRef(null);
  const cardRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const timer = window.setTimeout(() => cancelBtnRef.current?.focus(), 20);
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onCancel?.();
      }
    };
    const onPointerDown = (event) => {
      if (isPopover && !isSubmitting && cardRef.current && !cardRef.current.contains(event.target)) {
        onCancel?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    if (isPopover) document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      if (isPopover) document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [isOpen, isPopover, isSubmitting, onCancel]);

  if (!mounted) return null;

  const confirmClass =
    tone === 'danger'
      ? 'bg-[var(--danger)] text-white hover:opacity-90'
      : 'bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]';

  if (isPopover) {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const popoverWidth = 264;
    const placeRight = anchorRect.right + 10 + popoverWidth <= vw && anchorRect.left < 280;
    const style = placeRight
      ? {
          left: `${Math.max(12, anchorRect.right + 10)}px`,
          bottom: `${Math.max(12, vh - anchorRect.bottom)}px`,
        }
      : {
          left: `${Math.min(vw - popoverWidth - 12, Math.max(12, anchorRect.left))}px`,
          bottom: `${Math.max(12, vh - anchorRect.top + 8)}px`,
        };

    return (
      <div
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        inert={!isOpen ? '' : undefined}
        style={style}
        className={`fixed z-50 w-[264px] rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3.5 shadow-xl transition-[opacity,transform] motion-reduce:transition-none ${
          entered
            ? 'opacity-100 translate-y-0 scale-100 duration-[160ms] ease-[cubic-bezier(.2,0,0,1)]'
            : 'pointer-events-none opacity-0 translate-y-1 scale-[0.98] duration-[100ms] ease-[cubic-bezier(.4,0,1,1)]'
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[var(--primary-subtle)] text-[var(--primary-ink)] border border-[var(--primary-border)]">
              <LogOut size={12} aria-hidden="true" />
            </span>
            <h2 id="confirm-dialog-title" className="text-[13px] font-semibold text-[var(--ink)]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close confirmation"
            className="rounded-md p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] disabled:opacity-50"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>

        {description && (
          <p id="confirm-dialog-desc" className="mt-1.5 text-[12px] leading-snug text-[var(--ink-muted)]">
            {description}
          </p>
        )}

        <div className="mt-3 flex items-center justify-end gap-1.5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="crm-button border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={`crm-button ${confirmClass} disabled:opacity-60`}
          >
            {isSubmitting ? 'Signing out...' : confirmLabel}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${entered ? '' : 'pointer-events-none'}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      inert={!isOpen ? '' : undefined}
    >
      <div
        className={`absolute inset-0 bg-black/45 backdrop-blur-xs transition-opacity duration-[180ms] ease-[cubic-bezier(.2,0,0,1)] motion-reduce:transition-none ${
          entered ? 'opacity-100' : 'opacity-0'
        }`}
        onClick={() => !isSubmitting && onCancel?.()}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full max-w-sm rounded-[14px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-xl transition-[opacity,transform] motion-reduce:transition-none ${
          entered
            ? 'opacity-100 translate-y-0 scale-100 duration-[220ms] ease-[cubic-bezier(.2,0,0,1)]'
            : 'opacity-0 translate-y-2 scale-[0.98] duration-[150ms] ease-[cubic-bezier(.4,0,1,1)]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-subtle)] text-[var(--primary-ink)] border border-[var(--primary-border)]">
              <LogOut size={15} aria-hidden="true" />
            </span>
            <h2 id="confirm-dialog-title" className="text-[15px] font-semibold text-[var(--ink)]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            aria-label="Close dialog"
            className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] disabled:opacity-50"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {description && (
          <p id="confirm-dialog-desc" className="mt-2.5 pl-[42px] text-[13px] leading-relaxed text-[var(--ink-muted)]">
            {description}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            disabled={isSubmitting}
            className="crm-button border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)] disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className={`crm-button ${confirmClass} disabled:opacity-60`}
          >
            {isSubmitting ? 'Signing out...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
