import type { Metadata, Viewport } from 'next';
import PwaManager from '@/components/pwa/PwaManager';
import { BRAND, SITE_URL } from '@/config/brand';
import { Inter } from 'next/font/google';
import './globals.css';

// Tipografía propia (descargada al compilar y servida desde la web: no depende de Google al abrirla)
const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Atalaya · Análisis técnico gratis',
  description: BRAND.description,
  openGraph: {
    type: 'website',
    locale: 'es_ES',
    siteName: 'Atalaya',
    title: 'Atalaya · Análisis técnico gratis',
    description: BRAND.description,
  },
  twitter: { card: 'summary_large_image', title: 'Atalaya · Análisis técnico gratis', description: BRAND.description },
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
    <html lang="es" data-theme="dark" className={inter.variable}>
      <body className="antialiased">
        {children}
        <div aria-hidden className="edge-tint edge-tint-top" />
        <div aria-hidden className="edge-tint edge-tint-bottom" />
        <PwaManager />
      </body>
    </html>
  );
}
