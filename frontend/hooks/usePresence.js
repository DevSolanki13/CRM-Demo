import { useEffect, useState } from 'react';

/**
 * Keeps a modal/drawer mounted during its exit CSS transition so open/close
 * animations are interruptible and reversible without snapping.
 */
export function usePresence(isOpen, durationMs = 180) {
  const [mounted, setMounted] = useState(isOpen);
  const [entered, setEntered] = useState(isOpen);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => setEntered(true));
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
      };
    }

    setEntered(false);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const timer = window.setTimeout(() => setMounted(false), reduced ? 0 : durationMs);
    return () => window.clearTimeout(timer);
  }, [isOpen, durationMs]);

  return { mounted, entered: isOpen && entered };
}
