'use client';
import { layoutStore } from '@/hooks/stores';
import ChartPane from './ChartPane';
import { usePhone } from '@/hooks/useMedia';

const GRID: Record<string, { count: number; cls: string }> = {
  '1': { count: 1, cls: 'grid-cols-1 grid-rows-1' },
  '2v': { count: 2, cls: 'grid-cols-2 grid-rows-1' },
  '2h': { count: 2, cls: 'grid-cols-1 grid-rows-2' },
  '4': { count: 4, cls: 'grid-cols-2 grid-rows-2' },
};

export default function ChartGrid() {
  const layout = layoutStore.use();
  const phone = usePhone();
  // en vertical, dos gráficos lado a lado quedarían demasiado estrechos: se apilan
  const g = GRID[phone && layout.mode === '2v' ? '2h' : layout.mode] ?? GRID['1'];
  return (
    <div className={`grid h-full w-full gap-px bg-[var(--border)] ${g.cls}`}>
      {layout.panes.slice(0, g.count).map((p, i) => (
        <ChartPane key={p.id} pane={p} index={i} active={layout.activePane === i} showBorder={g.count > 1} />
      ))}
    </div>
  );
}
