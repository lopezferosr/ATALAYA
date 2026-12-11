'use client';
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: string;
  /** false: sin botón de cerrar ni cierre al pulsar fuera o Esc (decisiones obligatorias) */
  dismissible?: boolean;
}

export default function Modal({ title, onClose, children, footer, width = 'max-w-lg', dismissible = true }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => dismissible && e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, dismissible]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px] compact:bg-[var(--elev)] compact:p-0 compact:backdrop-blur-none" onMouseDown={dismissible ? onClose : undefined}>
      <div
        className={`flex max-h-[90vh] w-full ${width} flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--elev)] text-[var(--text)] shadow-2xl compact:h-full compact:max-h-none compact:max-w-none compact:rounded-none compact:border-0 compact:shadow-none`}
        // en el móvil ocupa toda la pantalla: respeta muesca y barra de gestos
        style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3 compact:py-1.5 compact:pr-1.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          {dismissible && (
            <button onClick={onClose} aria-label="Cerrar" className="rounded p-1 text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)] compact:flex compact:h-11 compact:w-11 compact:items-center compact:justify-center">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-[var(--border)] px-4 py-3">{footer}</div>}
      </div>
    </div>
  );
}
