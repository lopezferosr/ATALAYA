import type { Metadata } from 'next';
import ClientApp from '@/components/ClientApp';

export const metadata: Metadata = {
  title: 'Atalaya · Gráficos',
  alternates: { canonical: '/app' },
};

export default function AppPage() {
  return <ClientApp />;
}
