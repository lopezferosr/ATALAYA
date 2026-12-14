'use client';
import { useEffect, useRef } from 'react';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from '@codemirror/view';
import { EditorState } from '@codemirror/state';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { javascript, javascriptLanguage } from '@codemirror/lang-javascript';
import { autocompletion, closeBrackets, closeBracketsKeymap, completionKeymap } from '@codemirror/autocomplete';
import type { Completion, CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import { bracketMatching, HighlightStyle, indentOnInput, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSave: () => void;
}

// ─── Autocompletado de la API de Atalaya ────────────────────────────
const fn = (label: string, detail: string, info: string): Completion => ({ label, type: 'function', detail, info, apply: `${label}(` });
const v = (label: string, info: string): Completion => ({ label, type: 'variable', info });

const API: Completion[] = [
  v('candles', 'Array de velas { time, open, high, low, close, volume }'),
  v('time', 'Array de tiempos (segundos UTC)'),
  v('open', 'Array de aperturas'),
  v('high', 'Array de máximos'),
  v('low', 'Array de mínimos'),
  v('close', 'Array de cierres'),
  v('volume', 'Array de volúmenes'),
  v('hl2', '(high + low) / 2'),
  v('hlc3', '(high + low + close) / 3'),
  v('bar_count', 'Número de velas'),
  { label: 'ta', type: 'namespace', info: 'Análisis técnico: ta.ema, ta.rsi, ta.crossover…' },
  fn('input', "(nombre, valorPorDefecto, { group, options, min, max, step, inline, tooltip, type })", 'Parámetro editable desde el engranaje de la leyenda'),
  { label: 'request', type: 'namespace', info: "request.security('4h', (h) => [h.close, h.ta.ema(h.close, 200)]): otra temporalidad, sin repintado" },
  { label: 'label', type: 'namespace', info: "label.new({ x, y, text, style: 'up'|'down'|'left', color, textColor, size })" },
  { label: 'line', type: 'namespace', info: "line.new({ x1, y1, x2, y2, color, width, style, extend: 'right' })" },
  { label: 'table', type: 'namespace', info: "table.new('top_right', { bgColor }).cell(col, fila, texto, { color, size })" },
  { label: 'color', type: 'namespace', info: 'color.red, color.new(color.green, 80)…' },
  fn('bgcolor', '(colores[])', 'Color de fondo por vela (null = sin color)'),
  fn('alert', "(mensaje, { index, freq: 'bar'|'close' })", 'Aviso para las alertas «Cualquier llamada a alert()»'),
  fn('alertcondition', '(título, bools[], mensaje)', 'Condición seleccionable al crear una alerta'),
  fn('session', "(i, 'HHMM-HHMM', zona = 'UTC')", '¿La vela i abre dentro de la sesión?'),
  fn('formatTime', "(t, 'dd/MM HH:mm', zona)", 'Fecha/hora formateada'),
  fn('fmt', "(x, '#.00')", 'Número con formato estilo Pine'),
  fn('shift', '(serie, k = 1)', 'Serie desplazada k velas (como serie[k] en Pine)'),
  { label: 'persist', type: 'variable', detail: 'memoria entre ejecuciones', info: 'Objeto que se conserva entre ejecuciones en el gráfico en vivo (null en replay y probador)' },
  fn('plot', "(valores, { title, color, lineWidth, type, pane, style })", "Dibuja una serie. pane:'main' = gráfico principal; otro nombre = panel inferior"),
  fn('histogram', '(valores, opts)', 'Histograma (atajo de plot con type histogram)'),
  fn('hline', "(precio, { pane, color, style, title })", 'Línea horizontal fija'),
  fn('buy', '(i, texto?, color?)', 'Flecha de compra bajo la vela i'),
  fn('sell', '(i, texto?, color?)', 'Flecha de venta sobre la vela i'),
  fn('marker', "(i, { position, shape, color, text })", "Marcador personalizado: position 'above'|'below'|'in'"),
  fn('box', '({ from, to, top, bottom, color, fill, label, extend })', 'Caja / zona de rango entre las velas from y to'),
  fn('na', '(v)', '¿Es null/NaN?'),
  fn('nz', '(v, d = 0)', 'Sustituye null/NaN por d'),
  fn('log', '(...valores)', 'Escribe en la consola del editor'),
];

const TA: Completion[] = [
  fn('sma', '(src, len)', 'Media móvil simple'),
  fn('ema', '(src, len)', 'Media móvil exponencial'),
  fn('rma', '(src, len)', 'Media de Wilder (RMA)'),
  fn('wma', '(src, len)', 'Media ponderada'),
  fn('stdev', '(src, len)', 'Desviación típica'),
  fn('highest', '(src, len)', 'Máximo de las últimas len velas'),
  fn('lowest', '(src, len)', 'Mínimo de las últimas len velas'),
  fn('change', '(src, len = 1)', 'Diferencia con len velas atrás'),
  fn('rsi', '(src, len = 14)', 'Índice de fuerza relativa'),
  fn('atr', '(len = 14)', 'Average True Range'),
  fn('tr', '()', 'True Range'),
  fn('macd', '(src, fast = 12, slow = 26, signal = 9)', 'Devuelve { macd, signal, hist }'),
  fn('bb', '(src, len = 20, mult = 2)', 'Bandas de Bollinger: { middle, upper, lower }'),
  fn('dmi', '(diLen = 14, adxLen = 14)', 'DMI/ADX: { plus, minus, adx }'),
  fn('supertrend', '(factor = 3, atrLen = 10)', 'Supertrend: { value, direction } (-1 alcista)'),
  fn('pivothigh', '(src, izq, der)', 'Pivote alto confirmado der velas después'),
  fn('pivotlow', '(src, izq, der)', 'Pivote bajo confirmado der velas después'),
  fn('barssince', '(bools)', 'Velas desde la última vez que se cumplió'),
  fn('valuewhen', '(bools, src, n = 0)', 'Valor de src la n-ésima vez que se cumplió'),
  fn('stoch', '(src, high, low, len)', 'Estocástico'),
  fn('percentile_linear_interpolation', '(src, len, pct)', 'Percentil móvil'),
  fn('vwap', '()', 'VWAP diario'),
  fn('crossover', '(a, b, i)', '¿a cruza por encima de b en la vela i?'),
  fn('crossunder', '(a, b, i)', '¿a cruza por debajo de b en la vela i?'),
];

function atalayaCompletions(ctx: CompletionContext): CompletionResult | null {
  const member = ctx.matchBefore(/ta\.\w*/);
  if (member) return { from: member.from + 3, options: TA, validFor: /^\w*$/ };
  const word = ctx.matchBefore(/\w+/);
  if (!word || (word.from === word.to && !ctx.explicit)) return null;
  return { from: word.from, options: API, validFor: /^\w*$/ };
}

// ─── Tema minimalista (usa las variables CSS de la app) ─────────────
const theme = EditorView.theme({
  '&': { height: '100%', fontSize: '12.5px', backgroundColor: 'transparent', color: 'var(--text)' },
  '.cm-scroller': { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', lineHeight: '1.55' },
  '.cm-content': { caretColor: 'var(--accent)', padding: '8px 0' },
  '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--muted)', border: 'none', opacity: '0.6' },
  '.cm-activeLine': { backgroundColor: 'var(--hover)' },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--text)' },
  '&.cm-focused': { outline: 'none' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'rgba(59,130,246,0.25) !important' },
  '.cm-cursor': { borderLeftColor: 'var(--accent)' },
  '.cm-tooltip': { backgroundColor: 'var(--elev)', border: '1px solid var(--border)', borderRadius: '8px', overflow: 'hidden' },
  '.cm-tooltip-autocomplete > ul > li': { padding: '3px 8px', fontSize: '12px' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected]': { backgroundColor: 'var(--hover)', color: 'var(--text)' },
  '.cm-tooltip-autocomplete > ul > li[aria-selected] .cm-completionLabel': { color: 'var(--accent)' },
  '.cm-completionDetail': { color: 'var(--muted)', fontStyle: 'normal', marginLeft: '6px' },
  '.cm-completionInfo': { padding: '6px 8px', fontSize: '11.5px', maxWidth: '320px' },
  '.cm-matchingBracket': { backgroundColor: 'rgba(59,130,246,0.2)', outline: 'none' },
});

const highlight = HighlightStyle.define([
  { tag: t.comment, color: '#5c6370', fontStyle: 'italic' },
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operatorKeyword], color: '#c678dd' },
  { tag: [t.string, t.special(t.string)], color: '#98c379' },
  { tag: [t.number, t.bool, t.null], color: '#d19a66' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#61afef' },
  { tag: t.propertyName, color: '#e5c07b' },
  { tag: t.definition(t.variableName), color: '#e06c75' },
  { tag: [t.operator, t.punctuation, t.bracket], color: '#8a90a0' },
]);

/** Editor CodeMirror 6: resaltado JS, autocompletado de la API, Ctrl/Cmd+S guarda */
export default function CodeEditor({ value, onChange, onSave }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const cbs = useRef({ onChange, onSave });
  cbs.current = { onChange, onSave };

  useEffect(() => {
    if (!host.current) return;
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          javascript(),
          javascriptLanguage.data.of({ autocomplete: atalayaCompletions }),
          autocompletion({ activateOnTyping: true, icons: false }),
          syntaxHighlighting(highlight),
          theme,
          EditorState.tabSize.of(2),
          keymap.of([
            { key: 'Mod-s', preventDefault: true, run: () => { cbs.current.onSave(); return true; } },
            ...closeBracketsKeymap,
            ...completionKeymap,
            ...historyKeymap,
            indentWithTab,
            ...defaultKeymap,
          ]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cbs.current.onChange(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => {
      v.destroy();
      view.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar cuando cambia el script desde fuera (cargar plantilla, cambiar de script…)
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) {
      v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
    }
  }, [value]);

  return <div ref={host} className="h-full min-h-0 overflow-hidden" />;
}
