'use client';
import dynamic from 'next/dynamic';

// Igual que la app: dependen de localStorage, WebSocket y canvas → sólo en el navegador
const loading = () => (
  <div className="flex h-full w-full items-center justify-center bg-[var(--bg)] text-sm text-[var(--muted)]">Cargando directo…</div>
);
const Room = dynamic(() => import('./LiveRoomView'), { ssr: false, loading });
const Lobby = dynamic(() => import('./LiveLobby'), { ssr: false, loading });

export const LiveRoomClient = ({ id }: { id: string }) => <Room id={id} />;
export const LiveLobbyClient = () => <Lobby />;
