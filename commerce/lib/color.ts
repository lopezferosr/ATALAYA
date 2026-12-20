import type { Palette } from './types';

/** Utilidades de color: contraste WCAG y paletas a partir de un tono base. */

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.padEnd(6, '0').slice(0, 6);
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}

export function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return rgbToHex(255 * f(0), 255 * f(8), 255 * f(4));
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Texto legible (blanco o casi negro) sobre un color. */
export function readableOn(bg: string): string {
  return contrast(bg, '#ffffff') >= contrast(bg, '#111111') ? '#ffffff' : '#111111';
}

export const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

/** Paleta completa y accesible a partir de un tono (0-360) y un estilo. */
export function paletteFromHue(hue: number, style: 'calido' | 'frio' | 'neutro' | 'vibrante' = 'neutro'): Palette {
  const sat = style === 'vibrante' ? 72 : style === 'neutro' ? 28 : 45;
  let primaryL = 32;
  let primary = hslToHex(hue, sat, primaryL);
  while (contrast(primary, '#ffffff') < 4.5 && primaryL > 10) primary = hslToHex(hue, sat, (primaryL -= 3));
  const accent = hslToHex((hue + (style === 'frio' ? 180 : 32)) % 360, Math.min(85, sat + 25), 55);
  const background = style === 'calido' ? hslToHex(hue, 30, 97) : hslToHex(hue, 12, 98);
  return {
    primary,
    primaryText: readableOn(primary),
    accent,
    background,
    surface: hslToHex(hue, 18, 94),
    text: hslToHex(hue, 15, 12),
    muted: hslToHex(hue, 8, 40),
    border: hslToHex(hue, 12, 86),
  };
}

/** Corrige una paleta para que texto/fondo y botón cumplan contraste AA. */
export function ensureAccessible(p: Palette): Palette {
  const out = { ...p };
  if (!isHex(out.text) || contrast(out.text, out.background) < 4.5) out.text = readableOn(out.background) === '#ffffff' ? '#ffffff' : '#141414';
  if (!isHex(out.primaryText) || contrast(out.primaryText, out.primary) < 4.5) out.primaryText = readableOn(out.primary);
  if (!isHex(out.muted) || contrast(out.muted, out.background) < 4.5) out.muted = luminance(out.background) > 0.5 ? '#555555' : '#bbbbbb';
  return out;
}
