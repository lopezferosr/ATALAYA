import { z } from 'zod';
import { body, json, route } from '@/lib/server/api';
import { syncOrders } from '@/lib/server/shopify/sync';

export const maxDuration = 300;
const Input = z.object({ connectionId: z.string(), days: z.number().int().min(1).max(365).default(90) });

export const POST = route(async (req) => {
  const data = await body(req, Input);
  return json({ synced: await syncOrders(data.connectionId, data.days) });
});
