import type { ChartSettings } from '@/types';

/**
 * Tema «Atalaya»: identidad propia, sobria y luminosa. Grafito neutro (sin tinte azul) en oscuro,
 * blanco papel en claro, un único azul índigo como acento y verdes/rojos templados para las velas.
 */
export const ATALAYA_LIGHT: Partial<ChartSettings> = {
  uiTheme: 'light', bgMode: 'solid', bgColor: '#ffffff', bgTopColor: '#ffffff', bgBottomColor: '#ffffff',
  vertGridVisible: false, horzGridVisible: true,
  vertGridColor: '#f3f3f5', horzGridColor: '#f1f1f4', textColor: '#8a8a93', scaleBorderColor: '#ebebef',
  crosshairColor: '#b4b4bc', crosshairStyle: 'dashed',
  upColor: '#1f9d63', downColor: '#e5484d', wickUpColor: '#1f9d63', wickDownColor: '#e5484d',
  borderUpColor: '#1f9d63', borderDownColor: '#e5484d', lineColor: '#3d5ce0',
};

export const ATALAYA_DARK: Partial<ChartSettings> = {
  uiTheme: 'dark', bgMode: 'solid', bgColor: '#111113', bgTopColor: '#111113', bgBottomColor: '#111113',
  vertGridVisible: false, horzGridVisible: true,
  vertGridColor: '#19191c', horzGridColor: '#19191c', textColor: '#7c7c86', scaleBorderColor: '#232327',
  crosshairColor: '#4a4a52', crosshairStyle: 'dashed',
  upColor: '#2fbf80', downColor: '#f2555a', wickUpColor: '#2fbf80', wickDownColor: '#f2555a',
  borderUpColor: '#2fbf80', borderDownColor: '#f2555a', lineColor: '#6f8bff',
};

/** Ajustes que cambian el aspecto: si el usuario toca alguno, la apariencia deja de ser automática */
export const LOOK_KEYS = Object.keys(ATALAYA_LIGHT) as (keyof ChartSettings)[];

export const systemPrefersDark = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;

/** Mezcla dos colores #rrggbb (t = peso de b) */
export function mixHex(a: string, b: string, t: number): string {
  const p = (h: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(h.trim());
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const x = p(a);
  const y = p(b);
  if (!x || !y) return a;
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * Lleva los colores del gráfico a la interfaz: el lienzo marca el fondo, las barras y paneles
 * toman un matiz apenas distinto y las velas fijan los colores de subida y bajada.
 */
export function applyThemeVars(s: ChartSettings) {
  const root = document.documentElement;
  root.dataset.theme = s.uiTheme;
  root.style.colorScheme = s.uiTheme;
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', s.uiTheme);
  const bg = s.bgMode === 'solid' ? s.bgColor : s.bgTopColor;
  const ink = s.uiTheme === 'light' ? '#1b1b1f' : '#ffffff';
  root.style.setProperty('--bg', bg);
  root.style.setProperty('--panel', mixHex(bg, ink, s.uiTheme === 'light' ? 0.022 : 0.025));
  root.style.setProperty('--border', s.scaleBorderColor);
  root.style.setProperty('--up', s.upColor);
  root.style.setProperty('--down', s.downColor);
}

/**
 * Script que se ejecuta antes de pintar (en <head>): pone el tema guardado o el del sistema para que
 * no haya un destello del tema equivocado al abrir.
 */
export const THEME_BOOT_SCRIPT = `(function(){try{
var d=document.documentElement,s=null;try{s=JSON.parse(localStorage.getItem('atalaya:settings')||'null')}catch(e){}
var auto=!s||s.autoAppearance!==false||(s.designVersion||0)<3;
var dark=auto?matchMedia('(prefers-color-scheme: dark)').matches:s.uiTheme!=='light';
var t=dark?'dark':'light';d.dataset.theme=t;d.style.colorScheme=t;
if(!auto&&s){var bg=s.bgMode==='gradient'?s.bgTopColor:s.bgColor;if(bg)d.style.setProperty('--bg',bg);if(s.scaleBorderColor)d.style.setProperty('--border',s.scaleBorderColor);}
var m=document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');if(m&&!dark)m.setAttribute('content','default');
}catch(e){}})();`;
