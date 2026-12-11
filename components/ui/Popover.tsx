'use client';
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useCompact } from '@/hooks/useMedia';
import Sheet from './Sheet';

interface Props {
  trigger: (open: boolean) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  className?: string;
}

export default function Popover({ trigger, children, align = 'left', className = '' }: Props) {
  const [open, setOpen] = useState(false);
  const compact = useCompact();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // en el móvil la hoja inferior tiene su propio fondo para cerrar
    if (!open || compact) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, compact]);
  return (
    <div ref={ref} className="relative">
      <div onClick={() => setOpen((o) => !o)}>{trigger(open)}</div>
      {open && compact && (
        // en el móvil los menús salen como hoja inferior a todo lo ancho
        <Sheet onClose={() => setOpen(false)}>
          <div className={`${className} compact-sheet`} style={{ width: '100%', maxWidth: 'none' }}>
            {children(() => setOpen(false))}
          </div>
        </Sheet>
      )}
      {open && !compact && (
        <div
          className={`absolute top-full z-50 mt-1 rounded-lg border border-[var(--border)] bg-[var(--elev)] text-[var(--text)] shadow-xl shadow-black/30 ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${className}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
