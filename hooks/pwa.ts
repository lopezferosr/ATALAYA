'use client';
import { createStore } from '@/utils/store';

/** Evento no estándar de Chrome/Edge/Android para lanzar el diálogo de instalación */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface PwaState {
  /** diálogo nativo disponible (Chrome, Edge, Android) */
  canPrompt: boolean;
  /** ya se abre como app (pantalla de inicio / ventana propia) */
  standalone: boolean;
  /** iPhone/iPad: no hay diálogo, se instala desde Compartir */
  ios: boolean;
  /** aviso de instalación visible */
  bannerOpen: boolean;
}

export const pwaStore = createStore<PwaState>({ canPrompt: false, standalone: false, ios: false, bannerOpen: false });
const PREFS_KEY = 'atalaya:pwa';
/** Cuándo se cerró el aviso de instalación (se escribe al momento, sin esperar) */
export function bannerDismissedAt(): number {
  try {
    return Number(JSON.parse(localStorage.getItem(PREFS_KEY) || '{}').bannerDismissedAt) || 0;
  } catch {
    return 0;
  }
}

let deferred: BeforeInstallPromptEvent | null = null;

export function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function detectIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  // iPadOS se presenta como Mac con pantalla táctil
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function setDeferredPrompt(e: BeforeInstallPromptEvent | null) {
  deferred = e;
  pwaStore.set((s) => ({ ...s, canPrompt: !!e }));
}

/** Lanza el diálogo nativo. Devuelve true si el usuario aceptó. */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  setDeferredPrompt(null); // sólo se puede usar una vez
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === 'accepted';
}

export const openInstallHelp = () => pwaStore.set((s) => ({ ...s, bannerOpen: true }));
export const closeInstallHelp = (remember = true) => {
  pwaStore.set((s) => ({ ...s, bannerOpen: false }));
  if (remember) {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ bannerDismissedAt: Date.now() }));
    } catch { /* modo privado */ }
  }
};
