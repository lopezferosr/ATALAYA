import type { Metadata } from 'next';
import { LiveLobbyClient } from '@/components/live/LiveClient';

export const metadata: Metadata = { title: 'Directos · Atalaya' };

export default function Page() {
  return <LiveLobbyClient />;
}
