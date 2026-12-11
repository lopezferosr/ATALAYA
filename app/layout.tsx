import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Atalaya · Análisis técnico',
  description: 'Plataforma personal de análisis técnico estilo TradingView',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" data-theme="dark">
      <body className="antialiased">{children}</body>
    </html>
  );
}
