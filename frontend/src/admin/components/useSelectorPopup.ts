import { useEffect, useRef, type RefObject } from 'react';

/** Only popup dismissal and list scrolling are shared; each selector owns its values and keys. */
export function useSelectorPopup(root: RefObject<HTMLDivElement>, open: boolean, close: () => void, activeId?: string) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    // Consume the selector's Escape before the existing modal's document capture listener.
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && root.current?.contains(event.target as Node)) {
        event.preventDefault();
        event.stopPropagation();
        latest.current();
      }
    };
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) latest.current();
    };
    window.addEventListener('keydown', escape, true);
    document.addEventListener('pointerdown', outside, true);
    return () => {
      window.removeEventListener('keydown', escape, true);
      document.removeEventListener('pointerdown', outside, true);
    };
  }, [root, open]);
  useEffect(() => {
    if (!open || !activeId) return;
    const option = document.getElementById(activeId);
    const list = root.current?.querySelector<HTMLElement>('[data-selector-scroll]');
    if (!option || !list) return;
    const item = option.getBoundingClientRect(), bounds = list.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
  }, [root, open, activeId]);
}
