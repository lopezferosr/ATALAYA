'use client';
import dynamic from 'next/dynamic';
import { LogoMark } from './brand/Logo';

// La app depende de localStorage, WebSocket y canvas: sólo se renderiza en cliente
const AppShell = dynamic(() => import('./AppShell'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[var(--bg)]" role="status" aria-label="Cargando Atalaya">
      <LogoMark size={44} className="animate-pulse text-[var(--text)]" />
      <div className="h-0.5 w-24 overflow-hidden rounded-full bg-[var(--hover)]">
        <div className="skeleton h-full w-full" />
      </div>
    </div>
  ),
});

export default function ClientApp() {
  return <AppShell />;
}
