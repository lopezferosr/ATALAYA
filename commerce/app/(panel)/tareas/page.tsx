import Link from 'next/link';
import { desc } from 'drizzle-orm';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { getDb, schema } from '@/lib/db';
import { TASK_LABEL } from '@/lib/server/tasks';
import { dateTime } from '@/lib/format';
import { Card, EmptyState, PageHeader } from '@/components/ui';

export const metadata = { title: 'Historial de tareas' };

function duration(a: string, b: string | null) {
  if (!b) return '';
  const s = Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 1000));
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`;
}

export default async function TasksPage() {
  const db = await getDb();
  const [tasks, stores] = await Promise.all([
    db.select().from(schema.tasks).orderBy(desc(schema.tasks.startedAt)).limit(200),
    db.select({ id: schema.stores.id, name: schema.stores.name }).from(schema.stores),
  ]);
  const names = Object.fromEntries(stores.map((s) => [s.id, s.name]));
  return (
    <>
      <PageHeader title="Historial de tareas" description="Todo lo que la plataforma ha hecho por ti: generaciones, subidas a Shopify, sincronizaciones. Las 200 más recientes." />
      <Card>
        {tasks.length === 0 ? <EmptyState icon={<Clock size={20} />} title="Sin tareas todavía" text="Cuando generes una tienda o sincronices pedidos, aparecerá aquí." /> : (
          <ul className="divide-y divide-line">
            {tasks.map((t) => {
              const err = t.status === 'error';
              return (
                <li key={t.id} className="flex items-start gap-3 px-5 py-3.5">
                  {t.status === 'completada' ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-ok" /> : err ? <XCircle size={17} className="mt-0.5 shrink-0 text-bad" /> : <Clock size={17} className="mt-0.5 shrink-0 text-warn" />}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{TASK_LABEL[t.type] ?? t.type}{t.storeId && names[t.storeId] && <> · <Link href={`/tiendas/${t.storeId}`} className="text-brand">{names[t.storeId]}</Link></>}</p>
                    <p className="text-sm text-ink-2">{t.message}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-ink-3">
                    <p>{dateTime(t.startedAt)}</p>
                    <p>{t.status === 'en_curso' ? 'En curso' : duration(t.startedAt, t.finishedAt)}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
