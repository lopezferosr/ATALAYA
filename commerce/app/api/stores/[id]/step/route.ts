import { z } from 'zod';
import { body, json, route } from '@/lib/server/api';
import { runStep, STEPS } from '@/lib/server/pipeline';

export const maxDuration = 300;

const Input = z.object({ step: z.enum(STEPS), budget: z.number().min(0).optional(), days: z.number().int().min(7).max(120).optional() });

export const POST = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const data = await body(req, Input);
  return json(await runStep((await params).id, data.step, { budget: data.budget, days: data.days }));
});
