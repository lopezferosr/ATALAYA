import { z } from 'zod';
import { body, json, route } from '@/lib/server/api';
import { cleanTitle } from '@/lib/generator/extract';
import { provideMissing } from '@/lib/server/pipeline';

const Input = z.object({
  // Un título o una descripción largos se recortan: no son motivo para rechazar el formulario.
  title: z.string().transform(cleanTitle).optional(),
  description: z.string().transform((d) => d.slice(0, 10000)).optional(),
  unitCost: z.number().positive().optional(),
  imageUrls: z.array(z.string()).max(20).optional(),
});

export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const data = await body(req, Input);
  return json(await provideMissing((await params).id, data));
});
