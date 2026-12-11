'use client';
import dynamic from 'next/dynamic';

// La app depende de localStorage, WebSocket y canvas: sólo se renderiza en cliente
const AppShell = dynamic(() => import('./AppShell'), {
  ssr: false,
  loading: () => (
    <div className="flex h-screen w-screen items-center justify-center bg-[#131722] text-sm text-[#787b86]">Cargando Atalaya…</div>
  ),
});

export default function ClientApp() {
  return <AppShell />;
}
