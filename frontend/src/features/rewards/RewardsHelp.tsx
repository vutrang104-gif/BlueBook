import { HelpCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

export function RewardsHelp({ label, children }: { label: string; children: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  return <span className="rewards-help" ref={root}
    onMouseEnter={() => setOpen(true)}
    onMouseLeave={() => { if (!root.current?.contains(document.activeElement)) setOpen(false); }}>
    <button type="button" className="rewards-help-button" aria-label={label}
      aria-describedby={open ? id : undefined} onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)} onClick={() => setOpen(true)}
      onKeyDown={event => { if (event.key === 'Escape') { setOpen(false); event.stopPropagation(); } }}>
      <HelpCircle size={17} aria-hidden="true"/>
    </button>
    {open && <span id={id} className="rewards-tooltip" role="tooltip">{children}</span>}
  </span>;
}
