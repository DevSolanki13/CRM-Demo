import React, { useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';

const CROP_VIEW_SIZE = 240;
const OUTPUT_SIZE = 256;

function clampOffset(value, maxOffset) {
  return Math.max(-maxOffset, Math.min(maxOffset, value));
}

export function AvatarCropModal({ imageSrc, onCancel, onConfirm }) {
  const [natural, setNatural] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);
  const imgRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const baseScale = natural
    ? Math.max(CROP_VIEW_SIZE / natural.width, CROP_VIEW_SIZE / natural.height)
    : 1;
  const displayWidth = natural ? natural.width * baseScale * zoom : CROP_VIEW_SIZE;
  const displayHeight = natural ? natural.height * baseScale * zoom : CROP_VIEW_SIZE;
  const maxOffsetX = Math.max(0, (displayWidth - CROP_VIEW_SIZE) / 2);
  const maxOffsetY = Math.max(0, (displayHeight - CROP_VIEW_SIZE) / 2);

  const clampedOffset = {
    x: clampOffset(offset.x, maxOffsetX),
    y: clampOffset(offset.y, maxOffsetY),
  };

  const updateZoom = (nextRaw) => {
    const nextZoom = Math.max(1, Math.min(3, Number(nextRaw)));
    setZoom(nextZoom);
    if (!natural) return;
    const nextMaxX = Math.max(0, (natural.width * baseScale * nextZoom - CROP_VIEW_SIZE) / 2);
    const nextMaxY = Math.max(0, (natural.height * baseScale * nextZoom - CROP_VIEW_SIZE) / 2);
    setOffset(prev => ({
      x: clampOffset(prev.x, nextMaxX),
      y: clampOffset(prev.y, nextMaxY),
    }));
  };

  const handlePointerDown = (event) => {
    if (!natural) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: clampedOffset.x,
      originY: clampedOffset.y,
    };
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current) return;
    const dx = event.clientX - dragRef.current.startX;
    const dy = event.clientY - dragRef.current.startY;
    setOffset({
      x: clampOffset(dragRef.current.originX + dx, maxOffsetX),
      y: clampOffset(dragRef.current.originY + dy, maxOffsetY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (event) => {
    event.preventDefault();
    const step = event.deltaY < 0 ? 0.1 : -0.1;
    updateZoom((zoom + step).toFixed(2));
  };

  const handleReset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleApply = () => {
    const img = imgRef.current;
    if (!img || !natural) return;
    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ratio = OUTPUT_SIZE / CROP_VIEW_SIZE;
    const drawWidth = displayWidth * ratio;
    const drawHeight = displayHeight * ratio;
    const drawX = (OUTPUT_SIZE - drawWidth) / 2 + clampedOffset.x * ratio;
    const drawY = (OUTPUT_SIZE - drawHeight) / 2 + clampedOffset.y * ratio;

    ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
    onConfirm(canvas.toDataURL('image/jpeg', 0.86));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Adjust profile photo"
    >
      <div className="w-full max-w-[380px] rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[var(--ink)]">Adjust photo</h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">Drag to reposition and use the slider to zoom.</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close photo editor"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        {/* Circular Crop Viewport */}
        <div className="flex justify-center py-2">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
            style={{ width: CROP_VIEW_SIZE, height: CROP_VIEW_SIZE }}
            className="relative select-none overflow-hidden rounded-full border-2 border-[var(--primary)] bg-[var(--canvas)] cursor-grab active:cursor-grabbing touch-none"
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const { naturalWidth, naturalHeight } = e.currentTarget;
                if (naturalWidth > 0 && naturalHeight > 0) {
                  setNatural({ width: naturalWidth, height: naturalHeight });
                }
              }}
              style={{
                width: displayWidth,
                height: displayHeight,
                transform: `translate(${clampedOffset.x}px, ${clampedOffset.y}px)`,
                position: 'absolute',
                left: '50%',
                top: '50%',
                marginLeft: -displayWidth / 2,
                marginTop: -displayHeight / 2,
                maxWidth: 'none',
                pointerEvents: 'none',
              }}
            />
          </div>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => updateZoom(Math.max(1, zoom - 0.15).toFixed(2))}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer"
          >
            <Minus size={14} aria-hidden="true" />
          </button>
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(e) => updateZoom(e.target.value)}
            aria-label="Zoom level"
            className="flex-1 accent-[var(--primary)] cursor-pointer"
          />
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => updateZoom(Math.min(3, zoom + 0.15).toFixed(2))}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink)] hover:border-[var(--primary)] cursor-pointer"
          >
            <Plus size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset crop"
            title="Reset position and zoom"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--canvas)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] pt-3.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-3.5 py-2 text-xs font-semibold text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!natural}
            onClick={handleApply}
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--primary-hover)] disabled:opacity-50 cursor-pointer"
          >
            Apply photo
          </button>
        </div>
      </div>
    </div>
  );
}

export default AvatarCropModal;
