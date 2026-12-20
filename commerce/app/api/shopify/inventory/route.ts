import { HttpError, json, route } from '@/lib/server/api';
import { fetchInventory } from '@/lib/server/shopify/sync';

export const GET = route(async (req) => {
  const id = new URL(req.url).searchParams.get('connectionId');
  if (!id) throw new HttpError(400, 'Falta la conexión');
  return json(await fetchInventory(id));
});
