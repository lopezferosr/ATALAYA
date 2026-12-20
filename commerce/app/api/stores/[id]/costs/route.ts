import { z } from 'zod';
import { body, json, route } from '@/lib/server/api';
import { updateCosts } from '@/lib/server/pipeline';
import { CostsSchema } from '@/lib/validation';


const Input = z.object({ costs: CostsSchema, price: z.number().positive().optional() });

export const PUT = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const data = await body(req, Input);
  return json(await updateCosts((await params).id, data.costs, data.price));
});
