'use client';
import { useEffect, useRef } from 'react';
import { REACTIONS, reactionBus } from '@/services/live';

/** Capa de reacciones que suben flotando (se pone encima del gráfico) */
export function ReactionsLayer() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = 0;
    return reactionBus.on((emoji) => {
      const box = ref.current;
      if (!box || active > 40) return; // con una lluvia de reacciones no se satura la pantalla
      active++;
      const el = document.createElement('span');
      el.textContent = emoji;
      el.style.cssText = `position:absolute;bottom:12px;right:${8 + Math.random() * 18}%;font-size:${22 + Math.random() * 10}px;will-change:transform,opacity;`;
      box.appendChild(el);
      const drift = (Math.random() - 0.5) * 60;
      const anim = el.animate(
        [
          { transform: 'translate(0,0) scale(0.6)', opacity: 0 },
          { transform: `translate(${drift / 3}px,-30px) scale(1.1)`, opacity: 1, offset: 0.15 },
          { transform: `translate(${drift}px,-220px) scale(1)`, opacity: 0 },
        ],
        { duration: 2200 + Math.random() * 600, easing: 'cubic-bezier(.2,.7,.4,1)' },
      );
      anim.onfinish = () => {
        el.remove();
        active--;
      };
    });
  }, []);
  return <div ref={ref} className="pointer-events-none absolute inset-0 z-20 overflow-hidden" aria-hidden />;
}

/** Botonera de reacciones */
export function ReactionBar({ onReact }: { onReact: (e: string) => void }) {
  return (
    <div className="flex items-center gap-0.5">
      {REACTIONS.map((e) => (
        <button
          key={e}
          onClick={() => onReact(e)}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[17px] transition-transform active:scale-125 hover:bg-[var(--hover)] compact:h-10 compact:w-10"
          aria-label={`Reaccionar ${e}`}
        >
          {e}
        </button>
      ))}
    </div>
  );
}
