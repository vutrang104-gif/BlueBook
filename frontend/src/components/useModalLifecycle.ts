import { useEffect, useRef, type RefObject } from 'react';

const controls = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
const stack: HTMLElement[] = [];
let savedOverflow = '', savedPadding = '';

// Shared behavior for blocking dialogs; visual anatomy and submit rules stay with each owner.
export function useModalLifecycle(ref: RefObject<HTMLElement>, onClose: () => void, options: { busy?: boolean; initialFocus?: string; fallbackFocus?: string } = {}) {
  const latest = useRef({ onClose, ...options });
  latest.current = { onClose, ...options };
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!stack.length) {
      savedOverflow = document.body.style.overflow;
      savedPadding = document.body.style.paddingRight;
      const gap = window.innerWidth - document.documentElement.clientWidth;
      if (gap > 0) document.body.style.paddingRight = `${parseFloat(getComputedStyle(document.body).paddingRight) + gap}px`;
      document.body.style.overflow = 'hidden';
    }
    stack.push(dialog);
    const items = () => Array.from(dialog.querySelectorAll<HTMLElement>(controls)).filter(el => el.tabIndex >= 0 && el.getClientRects().length && !el.closest('[hidden], [inert]'));
    const focusInitial = () => (latest.current.initialFocus ? dialog.querySelector<HTMLElement>(latest.current.initialFocus) : null)?.focus();
    if (latest.current.initialFocus) focusInitial();
    if (!dialog.contains(document.activeElement)) dialog.focus();
    const top = () => stack[stack.length - 1] === dialog;
    const key = (event: KeyboardEvent) => {
      if (!top()) return;
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopImmediatePropagation();
        if (!latest.current.busy) latest.current.onClose();
      }
      if (event.key !== 'Tab') return;
      const list = items(), first = list[0], last = list[list.length - 1];
      if (!first) { event.preventDefault(); dialog.focus(); return; }
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || document.activeElement === dialog || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    const contain = (event: FocusEvent) => { if (top() && !dialog.contains(event.target as Node)) (items()[0] || dialog).focus(); };
    document.addEventListener('keydown', key, true);
    document.addEventListener('focusin', contain);
    return () => {
      stack.splice(stack.indexOf(dialog), 1);
      document.removeEventListener('keydown', key, true);
      document.removeEventListener('focusin', contain);
      if (!stack.length) { document.body.style.overflow = savedOverflow; document.body.style.paddingRight = savedPadding; }
      const restore = previous?.isConnected ? previous : latest.current.fallbackFocus ? document.querySelector<HTMLElement>(latest.current.fallbackFocus) : null;
      if (restore && (!stack.length || stack[stack.length - 1].contains(restore))) restore.focus();
    };
  }, [ref]);
}
