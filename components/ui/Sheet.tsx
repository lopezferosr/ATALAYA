'use client';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';

/**
 * Hoja inferior para móvil: ocupa el ancho de la pantalla, respeta la zona segura
 * inferior y se cierra pulsando fuera o con Esc.
 */
export default function Sheet({ onClose, children, className = '', title }: { onClose: () => void; children: ReactNode; className?: string; title?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  // se monta en <body>: así no lo recorta ni lo desplaza ningún contenedor (ventanas con desenfoque, cabecera…)
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col justify-end" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        role="dialog"
        aria-label={title}
        className={`relative flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-[var(--border)] bg-[var(--elev)] text-[var(--text)] shadow-2xl ${className}`}
        style={{ paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
      >
        <div className="flex shrink-0 justify-center pb-1 pt-2" onClick={onClose}>
          <span className="h-1 w-10 rounded-full bg-[var(--border)]" />
        </div>
        {title && <div className="shrink-0 px-4 pb-2 text-[13px] font-semibold">{title}</div>}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
