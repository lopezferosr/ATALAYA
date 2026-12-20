import { asc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { PageHeader } from '@/components/ui';
import { SuppliersManager } from '@/components/pages/SuppliersManager';

export const metadata = { title: 'Proveedores' };

export default async function SuppliersPage() {
  const db = await getDb();
  const [suppliers, stores] = await Promise.all([
    db.select().from(schema.suppliers).orderBy(asc(schema.suppliers.name)),
    db.select({ id: schema.stores.id, name: schema.stores.name, supplierId: schema.stores.supplierId }).from(schema.stores),
  ]);
  return (
    <>
      <PageHeader title="Proveedores" description="Quién fabrica o envía cada producto, plazos y condiciones. Asigna el proveedor a cada tienda desde su pestaña Producto." />
      <SuppliersManager suppliers={suppliers} stores={stores} />
    </>
  );
}
