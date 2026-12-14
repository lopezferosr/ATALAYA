'use client';
import { useState } from 'react';
import { Check, CodeXml, Copy, FunctionSquare, Search } from 'lucide-react';
import { layoutStore, scriptsStore, uiStore, useUserScripts } from '@/hooks/stores';
import { addIndicator } from '@/hooks/layoutActions';
import { BUILTIN_SCRIPTS } from '@/utils/builtinIndicators';
import Popover from '@/components/ui/Popover';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Menú «Indicadores»: integrados de un clic por categoría + scripts propios, con buscador */
export default function IndicatorsMenu({ buttonClass }: { buttonClass: string }) {
  return (
    <Popover
      className="w-80 p-0"
      trigger={() => (
        <button className={buttonClass} title="Indicadores">
          <FunctionSquare className="h-4 w-4" />
          <span className="hidden lg:inline">Indicadores</span>
        </button>
      )}
    >
      {(close) => <MenuBody close={close} />}
    </Popover>
  );
}

/** El contenido se monta al abrir: la búsqueda empieza vacía cada vez */
function MenuBody({ close }: { close: () => void }) {
  const scripts = useUserScripts();
  const layout = layoutStore.use();
  const pane = layout.panes[layout.activePane];
  const [q, setQ] = useState('');
  const match = (name: string, extra = '') => !q || norm(name + ' ' + extra).includes(norm(q));
  const added = (id: string) => pane.indicators.some((i) => i.scriptId === id);

  const builtins = BUILTIN_SCRIPTS.filter((s) => match(s.name, `${s.category} ${s.description}`));
  const categories = [...new Set(builtins.map((s) => s.category ?? 'Otros'))];
  const mine = scripts.filter((s) => match(s.name));

  /** Duplica un integrado como script propio y lo abre en el editor */
  const editCopy = (id: string) => {
    const src = BUILTIN_SCRIPTS.find((s) => s.id === id);
    if (!src) return;
    const copyId = `scr_${Date.now().toString(36)}`;
    scriptsStore.set((l) => [...l, { id: copyId, name: `${src.name} (copia)`, code: src.code, updatedAt: Date.now() }]);
    uiStore.set({ ...uiStore.get(), editorOpen: true, activeScriptId: copyId });
  };

  return (
    <div className="flex max-h-[70vh] flex-col">
      <div className="flex items-center gap-2 border-b border-[var(--border)] px-3 py-2">
        <Search className="h-3.5 w-3.5 text-[var(--muted)]" />
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar indicador…"
          className="w-full bg-transparent text-[12px] outline-none placeholder:text-[var(--muted)]"
        />
      </div>
      <div className="overflow-y-auto p-1">
        {categories.map((cat) => (
          <div key={cat}>
            <div className="px-2.5 pb-1 pt-2 text-[10px] uppercase tracking-wider text-[var(--muted)]">{cat}</div>
            {builtins.filter((s) => (s.category ?? 'Otros') === cat).map((s) => (
              <div key={s.id} className="group flex items-center rounded-md hover:bg-[var(--hover)]">
                <button
                  onClick={() => { addIndicator(layout.activePane, s.id); close(); }}
                  className="flex min-w-0 flex-1 flex-col items-start px-2.5 py-1.5 text-left compact:py-2.5"
                >
                  <span className="flex items-center gap-1.5 text-[12px]">
                    {s.name}
                    {added(s.id) && <Check className="h-3 w-3 text-[var(--accent)]" aria-label="ya añadido" />}
                  </span>
                  <span className="truncate text-[10.5px] text-[var(--muted)]">{s.description}</span>
                </button>
                <button
                  onClick={() => { editCopy(s.id); close(); }}
                  title="Duplicar y editar el código"
                  aria-label={`Duplicar ${s.name} y editar`}
                  className="mr-1 hidden rounded p-1 text-[var(--muted)] hover:text-[var(--text)] group-hover:block [@media(hover:none)]:block"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ))}
        {mine.length > 0 && (
          <div>
            <div className="px-2.5 pb-1 pt-2 text-[10px] uppercase tracking-wider text-[var(--muted)]">Mis scripts</div>
            {mine.map((s) => (
              <button
                key={s.id}
                onClick={() => { addIndicator(layout.activePane, s.id); close(); }}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] compact:py-3 hover:bg-[var(--hover)]"
              >
                <span className="flex-1">{s.name}</span>
                {added(s.id) && <Check className="h-3 w-3 text-[var(--accent)]" />}
                {s.template && <span className="text-[10px] text-[var(--muted)]">plantilla</span>}
              </button>
            ))}
          </div>
        )}
        {builtins.length === 0 && mine.length === 0 && <p className="px-3 py-4 text-center text-[12px] text-[var(--muted)]">Sin resultados</p>}
      </div>
      <div className="border-t border-[var(--border)] p-1">
        <button
          onClick={() => { uiStore.set({ ...uiStore.get(), editorOpen: true }); close(); }}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[12px] compact:py-3 hover:bg-[var(--hover)]"
        >
          <CodeXml className="h-4 w-4 text-[var(--accent)]" /> Abrir Pine Editor
        </button>
      </div>
    </div>
  );
}
