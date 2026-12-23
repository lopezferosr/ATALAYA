import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { aiAvailable } from '@/lib/server/ai';
import { PageHeader } from '@/components/ui';
import { SupportAssistant } from '@/components/pages/SupportAssistant';

export const metadata = { title: 'Atención al cliente' };

export default async function SupportPage() {
  const db = await getDb();
  const [stores, history, ai] = await Promise.all([
    db.select({ id: schema.stores.id, name: schema.stores.name }).from(schema.stores),
    db.select().from(schema.supportReplies).orderBy(desc(schema.supportReplies.createdAt)).limit(30),
    aiAvailable(),
  ]);
  return (
    <>
      <PageHeader title="Atención al cliente" description="Pega el mensaje de un cliente y obtén una respuesta sugerida basada en tus políticas reales. Tú decides qué enviar: la plataforma nunca responde sola." />
      <SupportAssistant stores={stores} history={history} ai={ai} />
    </>
  );
}
