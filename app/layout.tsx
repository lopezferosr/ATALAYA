import type { Metadata, Viewport } from 'next';
import PwaManager from '@/components/pwa/PwaManager';
import './globals.css';

export const metadata: Metadata = {
  title: 'Atalaya · Análisis técnico',
  description: 'Plataforma personal de análisis técnico estilo TradingView',
  applicationName: 'Atalaya',
  appleWebApp: { capable: true, title: 'Atalaya', statusBarStyle: 'black-translucent' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // la página no se amplía: el pellizco sólo hace zoom dentro del gráfico
  maximumScale: 1,
  userScalable: false,
  // en Android el teclado encoge la página en vez de tapar los campos
  interactiveWidget: 'resizes-content',
  themeColor: '#0e1014',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" data-theme="dark">
      <body className="antialiased">
        {children}
        <div aria-hidden className="edge-tint edge-tint-top" />
        <div aria-hidden className="edge-tint edge-tint-bottom" />
        <PwaManager />
      </body>
    </html>
  );
}
