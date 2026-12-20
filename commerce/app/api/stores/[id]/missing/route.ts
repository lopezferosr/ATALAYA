import { z } from 'zod';
import { body, json, route } from '@/lib/server/api';
import { provideMissing } from '@/lib/server/pipeline';

const Input = z.object({
  title: z.string().max(200).optional(),
  description: z.string().max(10000).optional(),
  unitCost: z.number().positive().optional(),
  imageUrls: z.array(z.string()).max(20).optional(),
});

export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const data = await body(req, Input);
  return json(await provideMissing((await params).id, data));
});
