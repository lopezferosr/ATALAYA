import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Atalaya · Análisis técnico',
    short_name: 'Atalaya',
    description: 'Gráficos, indicadores, dibujos, alertas y backtesting en una app ligera.',
    lang: 'es',
    dir: 'ltr',
    // la app vive en /app; id se mantiene en '/' para no duplicar instalaciones antiguas
    start_url: '/app?source=pwa',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: '#111113',
    theme_color: '#161618',
    categories: ['finance', 'productivity'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    screenshots: [
      { src: '/screenshots/movil.png', sizes: '1170x1992', type: 'image/png', form_factor: 'narrow', label: 'Gráfico en el móvil' },
      { src: '/screenshots/escritorio.png', sizes: '1600x900', type: 'image/png', form_factor: 'wide', label: 'Multigráfico en escritorio' },
    ],
  };
}
