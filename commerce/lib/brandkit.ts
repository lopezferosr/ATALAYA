import type { Brand, Palette } from './types';

/** Parejas tipográficas de Google Fonts (licencia OFL: uso comercial permitido). */
export const FONT_PAIRS = [
  { id: 'moderna', heading: 'Plus Jakarta Sans', body: 'Inter', mood: 'moderna, tecnológica, limpia' },
  { id: 'editorial', heading: 'Fraunces', body: 'Inter', mood: 'editorial, cálida, premium' },
  { id: 'elegante', heading: 'Cormorant Garamond', body: 'Manrope', mood: 'lujo, belleza, cuidado personal' },
  { id: 'amable', heading: 'Nunito', body: 'Nunito Sans', mood: 'cercana, familiar, bebés y mascotas' },
  { id: 'deportiva', heading: 'Archivo', body: 'Archivo', mood: 'energía, deporte, outdoor' },
  { id: 'geometrica', heading: 'Outfit', body: 'DM Sans', mood: 'minimalista, hogar, diseño' },
  { id: 'natural', heading: 'DM Serif Display', body: 'DM Sans', mood: 'natural, bienestar, orgánico' },
] as const;

export const FONT_OPTIONS: string[] = Array.from(new Set<string>(FONT_PAIRS.flatMap((p) => [p.heading, p.body]))).sort();

export function googleFontsHref(fonts: { heading: string; body: string }): string {
  const fam = (f: string) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;500;600;700`;
  const families = Array.from(new Set([fonts.heading, fonts.body])).map(fam).join('&');
  return `https://fonts.googleapis.com/css2?${families}&display=swap`;
}

const SYMBOLS: Record<Brand['logo']['symbol'], string> = {
  circulo: '<circle cx="20" cy="20" r="14" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="20" cy="20" r="5" fill="currentColor"/>',
  hoja: '<path d="M8 32C8 16 18 7 33 7c0 15-9 25-25 25z" fill="currentColor"/><path d="M10 30L26 14" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>',
  onda: '<path d="M4 24c5-8 10-8 16 0s11 8 16 0" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M4 15c5-8 10-8 16 0s11 8 16 0" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="4" stroke-linecap="round"/>',
  rombo: '<rect x="9" y="9" width="22" height="22" rx="4" transform="rotate(45 20 20)" fill="currentColor"/><rect x="15" y="15" width="10" height="10" rx="2" transform="rotate(45 20 20)" fill="#fff" fill-opacity=".6"/>',
  arco: '<path d="M6 32V20a14 14 0 0 1 28 0v12" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><circle cx="20" cy="22" r="4" fill="currentColor"/>',
  estrella: '<path d="M20 4l3.5 12.5L36 20l-12.5 3.5L20 36l-3.5-12.5L4 20l12.5-3.5z" fill="currentColor"/>',
};

export const SYMBOL_NAMES = Object.keys(SYMBOLS) as Brand['logo']['symbol'][];

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

/** Logotipo SVG original: símbolo geométrico + nombre en la tipografía de la marca. */
export function buildLogoSvg(opts: { name: string; style: Brand['logo']['style']; symbol: Brand['logo']['symbol']; palette: Palette; font: string }): string {
  const { name, style, symbol, palette, font } = opts;
  const label = esc(name);
  const fontFamily = esc(`'${font}', system-ui, sans-serif`);
  const textWidth = Math.max(60, Math.round(name.length * 15.5));
  if (style === 'monograma') {
    const initial = esc(name.trim().charAt(0).toUpperCase() || 'A');
    const w = 52 + textWidth;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 40" height="40" role="img" aria-label="${label}"><rect width="40" height="40" rx="11" fill="${palette.primary}"/><text x="20" y="27.5" text-anchor="middle" font-family="${fontFamily}" font-size="21" font-weight="700" fill="${palette.primaryText}">${initial}</text><text x="52" y="28" font-family="${fontFamily}" font-size="24" font-weight="700" letter-spacing="-0.5" fill="${palette.text}">${label}</text></svg>`;
  }
  if (style === 'wordmark') {
    const w = textWidth + 16;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 40" height="40" role="img" aria-label="${label}"><text x="0" y="29" font-family="${fontFamily}" font-size="27" font-weight="700" letter-spacing="-0.8" fill="${palette.text}">${label}</text><circle cx="${w - 8}" cy="25" r="4" fill="${palette.accent}"/></svg>`;
  }
  const w = 50 + textWidth;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} 40" height="40" role="img" aria-label="${label}"><g color="${palette.primary}">${SYMBOLS[symbol]}</g><text x="48" y="28" font-family="${fontFamily}" font-size="24" font-weight="700" letter-spacing="-0.5" fill="${palette.text}">${label}</text></svg>`;
}

/** Icono cuadrado (favicon / redes) a partir de la marca. */
export function buildIconSvg(brand: Pick<Brand, 'name' | 'palette' | 'fonts'>): string {
  const initial = esc(brand.name.trim().charAt(0).toUpperCase() || 'A');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="${brand.palette.primary}"/><text x="256" y="345" text-anchor="middle" font-family="${esc(`'${brand.fonts.heading}', system-ui, sans-serif`)}" font-size="280" font-weight="700" fill="${brand.palette.primaryText}">${initial}</text></svg>`;
}

/** Generador de nombres de marca sin IA: combina raíces evocadoras con terminaciones cortas. */
const ROOTS = ['nova', 'lumi', 'vela', 'brio', 'alba', 'kora', 'mira', 'sela', 'tava', 'oria', 'zeno', 'lira', 'nima', 'vita', 'roa', 'cala', 'duna', 'fera', 'ilo', 'mena'];
const ENDINGS = ['', 'o', 'la', 'ra', 'n', 'ly', 'va', 'ma', 'ko', 'via'];

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function templateNames(seed: string, count = 5): string[] {
  const h = hashString(seed);
  const out = new Set<string>();
  for (let i = 0; out.size < count && i < 50; i++) {
    const root = ROOTS[(h + i * 7) % ROOTS.length];
    const end = ENDINGS[(Math.floor(h / 13) + i * 3) % ENDINGS.length];
    let n = root + end;
    n = n.replace(/(a)a/, '$1').replace(/(o)o/, '$1');
    if (n.length >= 4 && n.length <= 9) out.add(n.charAt(0).toUpperCase() + n.slice(1));
  }
  return [...out];
}
