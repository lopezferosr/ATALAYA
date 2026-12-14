'use client';
import { useState } from 'react';
import { LayoutTemplate, Plus, Trash2 } from 'lucide-react';
import { layoutStore } from '@/hooks/stores';
import { applyTemplate, deleteTemplate, saveTemplate, templatesStore } from '@/hooks/templates';
import Popover from '@/components/ui/Popover';

/** Plantillas de gráfico: guardar el conjunto de indicadores actual y aplicarlo a otro gráfico */
export default function TemplatesMenu({ buttonClass }: { buttonClass: string }) {
  return (
    <Popover
      align="right"
      className="w-72 p-0"
      trigger={() => (
        <button className={buttonClass} title="Plantillas de gráfico">
          <LayoutTemplate className="h-4 w-4" />
        </button>
      )}
    >
      {(close) => <TemplatesBody close={close} />}
    </Popover>
  );
}

export function TemplatesBody({ close }: { close: () => void }) {
  const templates = templatesStore.use();
  const layout = layoutStore.use();
  const pane = layout.panes[layout.activePane];
  const [name, setName] = useState('');
  const [withStyle, setWithStyle] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);

  return (
    <div className="text-xs">
      <div className="px-3 pb-1 pt-2.5 text-[10px] uppercase tracking-wider text-[var(--muted)]">Plantillas</div>
      {templates.length === 0 && <p className="px-3 pb-2 text-[11px] text-[var(--muted)]">Aún no tienes plantillas. Guarda los indicadores de este gráfico para reutilizarlos en otro símbolo.</p>}
      <div className="max-h-60 overflow-y-auto px-1">
        {templates.map((t) => (
          <div key={t.id} className="group flex items-center rounded-md hover:bg-[var(--hover)]">
            <button onClick={() => { applyTemplate(t.id); close(); }} className="min-w-0 flex-1 px-2 py-1.5 text-left compact:py-3">
              <div className="truncate text-[12px]">{t.name}</div>
              <div className="text-[10.5px] text-[var(--muted)]">{t.indicators.length} indicadores{t.style ? ' · estilo de velas' : ''}</div>
            </button>
            <button
              aria-label={`Borrar plantilla ${t.name}`}
              onClick={() => {
                if (confirm !== t.id) { setConfirm(t.id); setTimeout(() => setConfirm(null), 2500); return; }
                deleteTemplate(t.id);
              }}
              className={`mr-1 rounded p-1 ${confirm === t.id ? 'text-[var(--down)]' : 'hidden text-[var(--muted)] group-hover:block [@media(hover:none)]:block'}`}
              title={confirm === t.id ? 'Pulsa otra vez para borrar' : 'Borrar'}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
      <form
        className="space-y-2 border-t border-[var(--border)] p-3"
        onSubmit={(e) => {
          e.preventDefault();
          saveTemplate(name || `${pane.symbol} ${pane.timeframe}`, withStyle);
          setName('');
        }}
      >
        <div className="text-[11px] text-[var(--muted)]">Guardar el gráfico activo ({pane.indicators.length} indicadores)</div>
        <div className="flex gap-1.5">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nombre, p. ej. Scalping oro"
            className="h-7 min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 outline-none focus:border-[var(--accent)]"
          />
          <button type="submit" disabled={pane.indicators.length === 0 && !withStyle} className="flex h-7 items-center gap-1 rounded-md bg-[var(--accent)] px-2.5 font-medium text-white disabled:opacity-40">
            <Plus className="h-3.5 w-3.5" /> Guardar
          </button>
        </div>
        <label className="flex items-center gap-2 text-[11px] text-[var(--muted)]">
          <input type="checkbox" checked={withStyle} onChange={(e) => setWithStyle(e.target.checked)} className="accent-[var(--accent)]" />
          Incluir tipo de gráfico y colores de velas
        </label>
      </form>
    </div>
  );
}
