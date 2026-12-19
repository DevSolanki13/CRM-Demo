import { useEffect, useState } from 'react';

/**
 * Measures the active tab/button ([aria-selected="true"], [aria-pressed="true"],
 * [aria-current="page"], or .is-active) inside containerRef and returns
 * { left, top, width, height, ready } for a 160ms sliding indicator.
 */
export function useSlidingIndicator(containerRef, activeKey) {
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, height: 0, ready: false });

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return undefined;

    const measure = () => {
      const active = root.querySelector('[aria-selected="true"], [aria-pressed="true"], [aria-current="page"], .is-active');
      if (!active) {
        setBox((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }
      const next = {
        left: active.offsetLeft,
        top: active.offsetTop,
        width: active.offsetWidth,
        height: active.offsetHeight,
        ready: active.offsetWidth > 0 && active.offsetHeight > 0,
      };
      setBox((prev) =>
        prev.left === next.left &&
        prev.top === next.top &&
        prev.width === next.width &&
        prev.height === next.height &&
        prev.ready === next.ready
          ? prev
          : next
      );
    };

    const raf = window.requestAnimationFrame(measure);
    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(measure);
      ro.observe(root);
    }
    window.addEventListener('resize', measure);
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [containerRef, activeKey]);

  return box;
}
