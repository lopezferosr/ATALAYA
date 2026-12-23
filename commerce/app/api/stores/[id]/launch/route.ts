import { z } from 'zod';
import { body, json, route } from '@/lib/server/api';
import { getStore, updateStore } from '@/lib/server/pipeline';
import { launchState } from '@/lib/server/launch';
import { MANUAL_LAUNCH_IDS } from '@/lib/launch';

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => json(await launchState(await getStore((await params).id))));

const Input = z.object({ item: z.enum(MANUAL_LAUNCH_IDS as [string, ...string[]]), done: z.boolean() });

/** Marca o desmarca un paso manual de la lista de lanzamiento. */
export const PUT = route<Ctx>(async (req, { params }) => {
  const { id } = await params;
  const data = await body(req, Input);
  const store = await getStore(id);
  await updateStore(id, { launch: { ...((store.launch as Record<string, boolean> | null) ?? {}), [data.item]: data.done } });
  return json(await launchState(await getStore(id)));
});
