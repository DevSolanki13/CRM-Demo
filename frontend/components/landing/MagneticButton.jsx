import { useRef } from 'react';

function canUseMagnet() {
  if (typeof window === 'undefined') return false;
  const fine = window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  return Boolean(fine && !reduced);
}

/**
 * Tactile micro-magnetic wrapper (max ~5px pull) for primary landing CTAs.
 * Automatically inert on touch devices and when prefers-reduced-motion is set.
 */
export function MagneticButton({
  as: Tag = 'button',
  strength = 0.18,
  maxOffset = 5,
  className = '',
  children,
  onPointerMove,
  onPointerLeave,
  ...props
}) {
  const ref = useRef(null);

  const handleMove = (event) => {
    onPointerMove?.(event);
    const el = ref.current;
    if (!el || !canUseMagnet()) return;
    const rect = el.getBoundingClientRect();
    const dx = event.clientX - (rect.left + rect.width / 2);
    const dy = event.clientY - (rect.top + rect.height / 2);
    const tx = Math.max(-maxOffset, Math.min(maxOffset, dx * strength));
    const ty = Math.max(-maxOffset, Math.min(maxOffset, dy * strength));
    el.style.transition = 'transform 90ms cubic-bezier(.22, 1, .36, 1), background-color 140ms ease, color 140ms ease';
    el.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0)`;
  };

  const handleLeave = (event) => {
    onPointerLeave?.(event);
    const el = ref.current;
    if (!el) return;
    el.style.transition = 'transform 320ms cubic-bezier(.22, 1, .36, 1), background-color 140ms ease, color 140ms ease';
    el.style.transform = 'translate3d(0, 0, 0)';
  };

  return (
    <Tag
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className={`active:!scale-[0.98] ${className}`}
      {...props}
    >
      {children}
    </Tag>
  );
}
