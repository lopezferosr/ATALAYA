'use client';
import { useEffect, useState } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import {
  pwaStore, bannerDismissedAt, detectStandalone, detectIOS, setDeferredPrompt, promptInstall,
  closeInstallHelp, type BeforeInstallPromptEvent,
} from '@/hooks/pwa';

const BANNER_DELAY_MS = 6000;
const BANNER_SNOOZE_MS = 14 * 24 * 3600 * 1000;

/** Recoge los ficheros estáticos ya cargados para que el service worker los guarde */
function loadedStaticUrls(): string[] {
  const urls = new Set<string>();
  for (const e of performance.getEntriesByType('resource')) {
    if (e.name.includes('/_next/static/')) urls.add(e.name);
  }
  document.querySelectorAll<HTMLScriptElement>('script[src]').forEach((s) => urls.add(s.src));
  document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]').forEach((l) => urls.add(l.href));
  return [...urls];
}

/**
 * Convierte la web en app instalable: registra el service worker, captura el diálogo
 * de instalación, sincroniza el color de la barra del sistema con el tema y muestra
 * en el móvil un aviso para añadirla a la pantalla de inicio.
 */
export default function PwaManager() {
  const [mounted, setMounted] = useState(false);
  const pwa = pwaStore.use();

  useEffect(() => {
    setMounted(true);
    const standalone = detectStandalone();
    const ios = detectIOS();
    pwaStore.set((s) => ({ ...s, standalone, ios }));

    // Service worker sólo en producción: en desarrollo cachear chunks estorba
    if ('serviceWorker' in navigator) {
      if (process.env.NODE_ENV === 'production') {
        navigator.serviceWorker
          .register('/sw.js', { scope: '/' })
          .then(() => navigator.serviceWorker.ready)
          .then((reg) => reg.active?.postMessage({ type: 'cache-urls', urls: loadedStaticUrls() }))
          .catch(() => undefined);
      } else {
        navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => undefined);
      }
    }

    const onPrompt = (e: Event) => {
      e.preventDefault(); // lo lanzamos nosotros desde el botón
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferredPrompt(null);
      closeInstallHelp(false);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);

    const mq = window.matchMedia('(display-mode: standalone)');
    const onMode = () => pwaStore.set((s) => ({ ...s, standalone: detectStandalone() }));
    mq.addEventListener('change', onMode);

    // Aviso automático sólo en pantallas táctiles pequeñas y si no se cerró hace poco
    const mobile = window.matchMedia('(pointer: coarse)').matches && Math.min(window.innerWidth, window.innerHeight) < 820;
    const snoozed = Date.now() - bannerDismissedAt() < BANNER_SNOOZE_MS;
    const timer = window.setTimeout(() => {
      const st = pwaStore.get();
      if (mobile && !snoozed && !st.standalone && (st.canPrompt || st.ios)) pwaStore.set((s) => ({ ...s, bannerOpen: true }));
    }, BANNER_DELAY_MS);

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      mq.removeEventListener('change', onMode);
      window.clearTimeout(timer);
    };
  }, []);

  // Sin zoom de página en iOS (Safari ignora user-scalable=no): se cancela el gesto de pellizco
  // del navegador; el gráfico sigue recibiendo sus toques y hace su propio zoom.
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const multi = (e: TouchEvent) => {
      if (e.touches.length > 1 && !(e.target as Element | null)?.closest?.('.chart-surface')) e.preventDefault();
    };
    document.addEventListener('gesturestart', stop, { passive: false });
    document.addEventListener('gesturechange', stop, { passive: false });
    document.addEventListener('touchmove', multi, { passive: false });
    return () => {
      document.removeEventListener('gesturestart', stop);
      document.removeEventListener('gesturechange', stop);
      document.removeEventListener('touchmove', multi);
    };
  }, []);

  // Móvil: al enfocar un campo, que el teclado no lo tape (iOS no siempre desplaza el contenido)
  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onFocus = (e: FocusEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.matches?.('input, textarea, select, [contenteditable="true"]')) return;
      clearTimeout(t);
      t = setTimeout(() => {
        // sólo si de verdad ha quedado fuera de la parte visible (por encima del teclado)
        const vv = window.visualViewport;
        if (!vv) return;
        const r = el.getBoundingClientRect();
        if (r.bottom > vv.offsetTop + vv.height - 8 || r.top < vv.offsetTop) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 350);
    };
    document.addEventListener('focusin', onFocus);
    return () => {
      clearTimeout(t);
      document.removeEventListener('focusin', onFocus);
    };
  }, []);

  // La barra de estado del móvil toma el color de la barra superior del tema activo
  useEffect(() => {
    if (!document.querySelector('meta[name="theme-color"]')) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    const sync = () => {
      const panel = getComputedStyle(document.documentElement).getPropertyValue('--panel').trim();
      if (!panel) return;
      // las variantes por modo claro/oscuro del <head> pasan a seguir al tema elegido en la app
      document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
        m.removeAttribute('media');
        if (m.content !== panel) m.content = panel;
      });
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'data-theme'] });
    return () => obs.disconnect();
  }, []);

  if (!mounted || !pwa.bannerOpen || pwa.standalone) return null;

  const install = async () => {
    const ok = await promptInstall();
    closeInstallHelp(!ok);
  };

  return (
    <div
      role="dialog"
      aria-label="Instalar Atalaya"
      className="fixed inset-x-0 bottom-0 z-[60] flex justify-center px-3"
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
    >
      <div className="flex w-full max-w-md items-start gap-3 rounded-xl surface-pop p-3 text-[var(--text)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="h-10 w-10 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="text-[13px] font-medium">Instala Atalaya</div>
          {pwa.canPrompt ? (
            <p className="mt-0.5 text-[12px] leading-snug text-[var(--muted)]">
              Ábrela desde la pantalla de inicio, a pantalla completa y sin la barra del navegador.
            </p>
          ) : (
            <p className="mt-0.5 text-[12px] leading-snug text-[var(--muted)]">
              Pulsa <Share className="inline h-3.5 w-3.5 -translate-y-px text-[var(--accent)]" aria-label="Compartir" /> (Compartir)
              y luego <span className="whitespace-nowrap">«Añadir a pantalla de inicio» <SquarePlus className="inline h-3.5 w-3.5 -translate-y-px" /></span>.
            </p>
          )}
          {pwa.canPrompt && (
            <button
              onClick={install}
              className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--accent)] px-3 text-[12px] font-medium text-white"
            >
              <Download className="h-3.5 w-3.5" /> Instalar
            </button>
          )}
        </div>
        <button
          onClick={() => closeInstallHelp()}
          title="Ahora no"
          className="-m-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--hover)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
