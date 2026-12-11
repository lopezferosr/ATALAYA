/** Identidad de Atalaya: nombre, colores y dirección pública (para la marca de agua de las imágenes) */
export const BRAND = {
  name: 'Atalaya',
  tagline: 'Tu atalaya sobre los mercados',
  description:
    'Gráficos en tiempo real, indicadores, dibujos, alertas, backtesting y salas en directo. Gratis, en el navegador y en el móvil.',
  /** Dirección que se imprime en las imágenes compartidas y en los textos legales */
  siteHost: (process.env.NEXT_PUBLIC_SITE_HOST || 'atalaya-gray.vercel.app').replace(/^https?:\/\//, '').replace(/\/$/, ''),
  colors: { bg: '#0e1014', ink: '#e6e8ee', accent: '#3b82f6', muted: '#6b7080' },
} as const;

export const SITE_URL = `https://${BRAND.siteHost}`;

/** Trazos del logotipo (viewBox 0 0 512 512): la «A» de atalaya con el vigía en la cima */
export const LOGO_PATHS = {
  peak: '132,376 256,136 380,376',
  bar: { x1: 168, y1: 296, x2: 344, y2: 296 },
  eye: { cx: 256, cy: 136, r: 26 },
} as const;
