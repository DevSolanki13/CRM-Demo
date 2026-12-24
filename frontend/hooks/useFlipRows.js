import { useCallback, useLayoutEffect, useRef } from 'react';

/**
 * Lightweight FLIP row-glide hook for dynamic tables/lists.
 * - Surviving items that change vertical position smoothly glide via translateY.
 * - Newly appearing items (filter cleared, sort match, or Undo restore) softly rise & fade in.
 */
export function useFlipRows(orderedIds) {
  const rowRefs = useRef(new Map());
  const prevTops = useRef(new Map());
  const activeAnims = useRef(new Map());
  const hasMounted = useRef(false);

  const getRowRef = useCallback((id) => (el) => {
    if (el) {
      rowRefs.current.set(id, el);
    } else {
      rowRefs.current.delete(id);
      const anim = activeAnims.current.get(id);
      if (anim) {
        anim.cancel();
        activeAnims.current.delete(id);
      }
    }
  }, []);

  useLayoutEffect(() => {
    const reduced = typeof window !== 'undefined'
      && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const nextTops = new Map();
    for (const id of orderedIds) {
      const el = rowRefs.current.get(id);
      if (el) {
        nextTops.set(id, el.getBoundingClientRect().top);
      }
    }

    if (hasMounted.current && !reduced && typeof Element !== 'undefined' && Element.prototype.animate) {
      let enterCount = 0;
      for (const id of orderedIds) {
        const el = rowRefs.current.get(id);
        const newTop = nextTops.get(id);
        if (!el || newTop === undefined) continue;

        const prevAnim = activeAnims.current.get(id);
        if (prevAnim) {
          prevAnim.cancel();
          activeAnims.current.delete(id);
        }

        const oldTop = prevTops.current.get(id);
        if (oldTop !== undefined) {
          const deltaY = oldTop - newTop;
          if (Math.abs(deltaY) >= 1) {
            const anim = el.animate(
              [{ transform: `translateY(${deltaY}px)` }, { transform: 'translateY(0)' }],
              { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
            );
            activeAnims.current.set(id, anim);
            anim.onfinish = () => activeAnims.current.delete(id);
          }
        } else {
          const delay = Math.min(enterCount * 24, 144);
          enterCount += 1;
          const anim = el.animate(
            [
              { opacity: 0, transform: 'translateY(8px)' },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            {
              duration: 240,
              delay,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              fill: 'backwards',
            }
          );
          activeAnims.current.set(id, anim);
          anim.onfinish = () => activeAnims.current.delete(id);
        }
      }
    }

    prevTops.current = nextTops;
    hasMounted.current = true;
  }, [orderedIds]);

  return getRowRef;
}
