'use client';
import { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';

/** Aviso discreto cuando el dispositivo se queda sin internet, y otro breve al recuperarlo */
export default function OfflineBanner() {
  const [online, setOnline] = useState(true);
  const [back, setBack] = useState(false);
  useEffect(() => {
    setOnline(navigator.onLine);
    let t = 0;
    const off = () => { setOnline(false); setBack(false); };
    const on = () => {
      setOnline(true);
      setBack(true);
      window.clearTimeout(t);
      t = window.setTimeout(() => setBack(false), 3000);
    };
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    return () => {
      window.removeEventListener('offline', off);
      window.removeEventListener('online', on);
      window.clearTimeout(t);
    };
  }, []);
  if (online && !back) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-[calc(env(safe-area-inset-top)+3.25rem)] z-[60] -translate-x-1/2"
    >
      <div
        className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-medium shadow-lg ${
          online ? 'border-[var(--up)]/30 bg-[var(--elev)] text-[var(--up)]' : 'border-[var(--warn)]/30 bg-[var(--elev)] text-[var(--warn)]'
        }`}
      >
        {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
        {online ? 'Conexión recuperada' : 'Sin conexión · los precios pueden no estar al día'}
      </div>
    </div>
  );
}
