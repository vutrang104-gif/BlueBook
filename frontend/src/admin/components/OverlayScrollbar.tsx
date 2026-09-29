import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

type Props = { scrollRef: RefObject<HTMLElement | null>; anchorRef: RefObject<HTMLElement | null>; thumbHeight: number; label: string; alwaysVisible?: boolean };

export function OverlayScrollbar({ scrollRef, anchorRef, thumbHeight, label, alwaysVisible = false }: Props) {
  const [metrics, setMetrics] = useState({ visible: false, top: 0 });
  const [active, setActive] = useState(false);
  const idleTimer = useRef<number | null>(null);

  const measure = useCallback(() => {
    const target = scrollRef.current;
    if (!target) return;
    const maxScroll = Math.max(0, target.scrollHeight - target.clientHeight);
    const height = Math.min(thumbHeight, Math.max(0, target.clientHeight - 8));
    const travel = Math.max(0, target.clientHeight - height - 8);
    const anchorTop = anchorRef.current?.getBoundingClientRect().top ?? target.getBoundingClientRect().top;
    const targetOffset = target.getBoundingClientRect().top - anchorTop;
    setMetrics({ visible: (alwaysVisible || maxScroll > 1) && height > 0, top: targetOffset + (maxScroll ? 4 + (target.scrollTop / maxScroll) * travel : 4) });
  }, [alwaysVisible, anchorRef, scrollRef, thumbHeight]);

  const showTemporarily = useCallback(() => {
    setActive(true);
    if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    idleTimer.current = window.setTimeout(() => setActive(false), 650);
  }, []);

  useEffect(() => {
    const target = scrollRef.current;
    if (!target) return;
    const resizeObserver = new ResizeObserver(measure);
    const observeChildren = () => {
      resizeObserver.disconnect();
      resizeObserver.observe(target);
      Array.from(target.children).forEach(child => resizeObserver.observe(child));
      measure();
    };
    const mutationObserver = new MutationObserver(observeChildren);
    const onScroll = () => { measure(); showTemporarily(); };
    observeChildren();
    mutationObserver.observe(target, { childList: true, subtree: true, characterData: true });
    target.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      target.removeEventListener('scroll', onScroll);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      if (idleTimer.current !== null) window.clearTimeout(idleTimer.current);
    };
  }, [measure, scrollRef, showTemporarily]);

  const beginDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = scrollRef.current;
    if (!target) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const thumb = event.currentTarget;
    const startY = event.clientY;
    const startScroll = target.scrollTop;
    const height = Math.min(thumbHeight, Math.max(0, target.clientHeight - 8));
    const travel = Math.max(1, target.clientHeight - height - 8);
    const maxScroll = Math.max(0, target.scrollHeight - target.clientHeight);
    setActive(true);
    const move = (moveEvent: PointerEvent) => { target.scrollTop = startScroll + ((moveEvent.clientY - startY) / travel) * maxScroll; };
    const end = () => {
      if (thumb.hasPointerCapture(event.pointerId)) thumb.releasePointerCapture(event.pointerId);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      showTemporarily();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end, { once: true });
  };

  if (!metrics.visible) return null;
  const target = scrollRef.current;
  return <div className={`bo-overlay-scrollbar${active ? ' is-active' : ''}`} style={{ height: thumbHeight, transform: `translateY(${metrics.top}px)` }} role="scrollbar" aria-label={label} aria-controls={target?.id} aria-orientation="vertical" aria-valuemin={0} aria-valuemax={target ? Math.max(0, target.scrollHeight - target.clientHeight) : 0} aria-valuenow={target?.scrollTop || 0} onPointerDown={beginDrag}/>;
}
