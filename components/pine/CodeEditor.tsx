'use client';
import { useRef } from 'react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSave: () => void;
  errorLine?: number | null;
}

/** Editor de código ligero: numeración de líneas, Tab = 2 espacios, Ctrl/Cmd+S guarda */
export default function CodeEditor({ value, onChange, onSave }: Props) {
  const gutter = useRef<HTMLDivElement>(null);
  const lines = value.split('\n').length;

  return (
    <div className="flex h-full min-h-0 overflow-hidden bg-[var(--bg)] font-mono text-[12.5px] leading-[19px]">
      <div ref={gutter} className="select-none overflow-hidden border-r border-[var(--border)] px-2 py-2 text-right text-[var(--muted)]">
        {Array.from({ length: lines }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <textarea
        value={value}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
            e.preventDefault();
            onSave();
            return;
          }
          if (e.key === 'Tab') {
            e.preventDefault();
            const ta = e.currentTarget;
            const start = ta.selectionStart;
            const end = ta.selectionEnd;
            const next = value.slice(0, start) + '  ' + value.slice(end);
            onChange(next);
            requestAnimationFrame(() => {
              ta.selectionStart = ta.selectionEnd = start + 2;
            });
          }
        }}
        className="h-full flex-1 resize-none whitespace-pre bg-transparent px-3 py-2 text-[var(--text)] outline-none"
      />
    </div>
  );
}
