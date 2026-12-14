import type { Metadata, Viewport } from 'next';
import PwaManager from '@/components/pwa/PwaManager';
import { BRAND, SITE_URL } from '@/config/brand';
import { Inter } from 'next/font/google';
import { THEME_BOOT_SCRIPT } from '@/utils/theme';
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
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#fafafa' },
    { media: '(prefers-color-scheme: dark)', color: '#161618' },
  ],
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // el tema (claro u oscuro) lo pone el script de <head> antes de pintar
    <html lang="es" className={inter.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="antialiased">
        {children}
        <div aria-hidden className="edge-tint edge-tint-top" />
        <div aria-hidden className="edge-tint edge-tint-bottom" />
        <PwaManager />
      </body>
    </html>
  );
}
