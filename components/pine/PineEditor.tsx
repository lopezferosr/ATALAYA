'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CodeXml, Plus, Save, Play, Trash2, ChevronDown, X, BookOpen, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { scriptsStore, uiStore, layoutStore, useUserScripts } from '@/hooks/stores';
import { tombstone } from '@/utils/scriptMerge';
import { addIndicator, removeScriptEverywhere } from '@/hooks/layoutActions';
import { indicatorResultsStore } from '@/hooks/ephemeral';
import { API_REFERENCE, NEW_SCRIPT_CODE, TEMPLATE_SCRIPTS } from '@/utils/scriptTemplates';
import { uid } from '@/utils/id';
import Popover from '@/components/ui/Popover';
import { useCompact } from '@/hooks/useMedia';
import dynamic from 'next/dynamic';

// CodeMirror sólo se descarga cuando se abre el editor
const CodeEditor = dynamic(() => import('./CodeEditor'), {
  ssr: false,
  loading: () => <div className="p-3 text-xs text-[var(--muted)]">Cargando editor…</div>,
});

export default function PineEditor() {
  const ui = uiStore.use();
  const scripts = useUserScripts();
  const layout = layoutStore.use();
  const results = indicatorResultsStore.use();
  const activeId = ui.activeScriptId && scripts.some((s) => s.id === ui.activeScriptId) ? ui.activeScriptId : scripts[0]?.id ?? null;
  const script = scripts.find((s) => s.id === activeId) ?? null;
  const [draft, setDraft] = useState(script?.code ?? '');
  const [name, setName] = useState(script?.name ?? '');
  const [showDocs, setShowDocs] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  // en el móvil el editor ocupa toda el área del gráfico y la consola va debajo del código
  const compact = useCompact();
  const loadedId = useRef<string | null>(null);

  // cargar el script seleccionado en el borrador
  useEffect(() => {
    if (script && loadedId.current !== script.id) {
      loadedId.current = script.id;
      setDraft(script.code);
      setName(script.name);
      setConfirmDel(false);
    }
  }, [script]);

  const dirty = !!script && (draft !== script.code || name !== script.name);
  const pane = layout.panes[layout.activePane];
  const instances = pane.indicators.filter((i) => i.scriptId === activeId);
  const onChart = instances.length > 0;
  const result = instances[0] ? results[instances[0].id] : undefined;

  const select = (id: string) => uiStore.set({ ...uiStore.get(), activeScriptId: id });

  const save = () => {
    if (!script) return;
    scriptsStore.set((list) => list.map((s) => (s.id === script.id ? { ...s, code: draft, name: name.trim() || 'Sin nombre', updatedAt: Date.now() } : s)));
  };

  const create = () => {
    const id = uid('scr_');
    scriptsStore.set((l) => [...l, { id, name: 'Mi indicador', code: NEW_SCRIPT_CODE, updatedAt: Date.now() }]);
    select(id);
  };

  const loadTemplate = (tplId: string) => {
    const tpl = TEMPLATE_SCRIPTS.find((t) => t.id === tplId)!;
    if (!scripts.some((s) => s.id === tplId)) scriptsStore.set((l) => [...l.filter((s) => s.id !== tplId), { ...tpl, updatedAt: Date.now() }]);
    select(tplId);
    loadedId.current = null;
    // probar con 1 clic: añadir al gráfico activo si no está
    const p = layoutStore.get().panes[layoutStore.get().activePane];
    if (!p.indicators.some((i) => i.scriptId === tplId)) addIndicator(layoutStore.get().activePane, tplId);
  };

  const run = () => {
    save();
    if (!onChart && script) addIndicator(layout.activePane, script.id);
  };

  const remove = () => {
    if (!script) return;
    if (!confirmDel) {
      setConfirmDel(true);
      setTimeout(() => setConfirmDel(false), 2500);
      return;
    }
    removeScriptEverywhere(script.id);
    scriptsStore.set((l) => l.map((s) => (s.id === script.id ? tombstone(s) : s)));
    loadedId.current = null;
    uiStore.set({ ...uiStore.get(), activeScriptId: null });
  };

  // redimensionar arrastrando el borde superior
  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = ui.editorHeight;
    const onMove = (ev: MouseEvent) => {
      const h = Math.max(160, Math.min(window.innerHeight - 200, startH + (startY - ev.clientY)));
      uiStore.set({ ...uiStore.get(), editorHeight: h });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const summary = useMemo(() => {
    if (!result) return null;
    return `${result.plots.length} plots · ${result.markers.length} marcadores · ${result.boxes.length} cajas · ${result.hlines.length} niveles · ${result.durationMs} ms`;
  }, [result]);

  const tb = 'flex items-center gap-1 rounded-md px-2 py-1 text-[12px] compact:h-11 compact:px-2.5 text-[var(--muted)] hover:bg-[var(--hover)] hover:text-[var(--text)] disabled:opacity-40';

  return (
    <section
      className={`flex shrink-0 flex-col border-t border-[var(--border)] bg-[var(--panel)] text-[var(--text)] ${compact ? 'absolute inset-0 z-40' : 'relative'}`}
      style={compact ? undefined : { height: ui.editorHeight }}
    >
      {!compact && <div onMouseDown={startResize} className="absolute -top-1 left-0 right-0 z-10 h-2 cursor-row-resize" />}
      <div className="no-scrollbar flex h-9 shrink-0 items-center gap-1 overflow-x-auto border-b border-[var(--border)] px-2 compact:h-12 [&>*]:shrink-0">
        <CodeXml className="h-4 w-4 text-[var(--accent)]" />
        <span className="mr-2 text-xs font-medium">Pine Editor</span>
        <Popover
          className="w-64 py-1"
          trigger={() => (
            <button className={`${tb} border border-[var(--border)]`}>
              {script?.name ?? 'Sin scripts'} {dirty && <span className="text-[var(--warn)]">●</span>}
              <ChevronDown className="h-3 w-3" />
            </button>
          )}
        >
          {(close) => (
            <div className="max-h-72 overflow-y-auto">
              {scripts.map((s) => (
                <button key={s.id} onClick={() => { select(s.id); close(); }} className={`flex w-full justify-between px-3 py-1.5 text-left text-xs hover:bg-[var(--hover)] ${s.id === activeId ? 'text-[var(--accent)]' : ''}`}>
                  {s.name}
                  {s.template && <span className="text-[10px] text-[var(--muted)]">plantilla</span>}
                </button>
              ))}
            </div>
          )}
        </Popover>
        <button className={tb} onClick={create}><Plus className="h-3.5 w-3.5" /> Nuevo</button>
        <button className={tb} onClick={save} disabled={!dirty} title="Ctrl/Cmd + S"><Save className="h-3.5 w-3.5" /> Guardar</button>
        <button className={`${tb} text-[var(--up)]`} onClick={run} disabled={!script}>
          <Play className="h-3.5 w-3.5" /> {onChart ? 'Guardar y actualizar' : 'Añadir al gráfico'}
        </button>
        <button className={`${tb} ${confirmDel ? 'text-[var(--down)]' : ''}`} onClick={remove} disabled={!script}>
          <Trash2 className="h-3.5 w-3.5" /> {confirmDel ? '¿Seguro?' : 'Eliminar'}
        </button>
        <div className="mx-1 h-4 w-px bg-[var(--border)]" />
        <Sparkles className="h-3.5 w-3.5 text-[var(--warn)]" />
        <span className="text-[11px] text-[var(--muted)]">Plantillas:</span>
        {TEMPLATE_SCRIPTS.map((t, i) => (
          <button key={t.id} className={tb} onClick={() => loadTemplate(t.id)} title={`Cargar "${t.name}" y añadirla al gráfico`}>
            {['Doble EMA', 'Rango 6h', 'RSI'][i]}
          </button>
        ))}
        <div className="flex-1" />
        <button className={`${tb} ${showDocs ? 'text-[var(--accent)]' : ''}`} onClick={() => setShowDocs((v) => !v)}><BookOpen className="h-3.5 w-3.5" /> API</button>
        <button className={`${tb} ${compact ? 'sticky right-0 h-11 w-11 justify-center bg-[var(--panel)]' : ''}`} onClick={() => uiStore.set({ ...ui, editorOpen: false })} title="Cerrar" aria-label="Cerrar editor"><X className="h-4 w-4" /></button>
      </div>
      {script ? (
        <div className={`flex min-h-0 flex-1 ${compact ? 'flex-col' : ''}`}>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="border-b border-[var(--border)] bg-transparent px-3 py-1 text-xs font-medium outline-none"
              placeholder="Nombre del indicador"
            />
            <div className="min-h-0 flex-1">
              <CodeEditor value={draft} onChange={setDraft} onSave={save} />
            </div>
          </div>
          <div className={`flex flex-col border-[var(--border)] ${compact ? 'h-[32%] border-t' : 'w-[38%] min-w-[280px] border-l'}`}>
            <div className="border-b border-[var(--border)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              {showDocs ? 'Referencia de la API' : `Consola · ${pane.symbol} ${pane.timeframe}`}
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-3 font-mono text-[11.5px] leading-relaxed">
              {showDocs ? (
                <pre className="whitespace-pre-wrap text-[var(--muted)]">{API_REFERENCE}</pre>
              ) : !onChart ? (
                <p className="text-[var(--muted)]">El script no está en el gráfico activo. Pulsa «Añadir al gráfico» para ejecutarlo con los datos OHLCV actuales.</p>
              ) : !result ? (
                <p className="text-[var(--muted)]">Ejecutando…</p>
              ) : (
                <div className="space-y-2">
                  {result.error ? (
                    <div className="flex items-start gap-1.5 text-[var(--down)]"><AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {result.error}</div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-[var(--up)]"><CheckCircle2 className="h-3.5 w-3.5" /> Ejecutado correctamente</div>
                  )}
                  <div className="text-[var(--muted)]">{summary}</div>
                  {dirty && <div className="text-[var(--warn)]">Hay cambios sin guardar: guarda para recalcular en el gráfico.</div>}
                  {result.logs.length > 0 && (
                    <div className="border-t border-[var(--border)] pt-2">
                      {result.logs.map((l, i) => <div key={i} className="whitespace-pre-wrap">› {l}</div>)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 items-center justify-center text-xs text-[var(--muted)]">Crea un script nuevo o carga una plantilla.</div>
      )}
    </section>
  );
}
