import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { LiveRoomClient } from '@/components/live/LiveClient';

export const metadata: Metadata = { title: 'Directo · Atalaya' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // el id de una sala es el id de usuario de quien emite (uuid)
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) notFound();
  return <LiveRoomClient id={id.toLowerCase()} />;
}
