'use client';
import dynamic from 'next/dynamic';

// La app depende de localStorage, WebSocket y canvas: sólo se renderiza en cliente
const AppShell = dynamic(() => import('./AppShell'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#0e1014] text-sm text-[#6b7080]">Cargando Atalaya…</div>
  ),
});

export default function ClientApp() {
  return <AppShell />;
}
