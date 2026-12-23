import { z } from 'zod';
import { body, HttpError, json, route } from '@/lib/server/api';
import { getStore } from '@/lib/server/pipeline';
import { activateOnShopify } from '@/lib/server/shopify/publish';

const Input = z.object({ confirmText: z.string(), publishTheme: z.boolean().default(false) });

/** Publica de verdad. Exige escribir el nombre de la marca como confirmación. */
export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const { id } = await params;
  const data = await body(req, Input);
  const store = await getStore(id);
  if (data.confirmText.trim().toLowerCase() !== store.name.trim().toLowerCase()) {
    throw new HttpError(400, 'Para publicar escribe exactamente el nombre de la marca');
  }
  return json(await activateOnShopify(id, { publishTheme: data.publishTheme }));
});
