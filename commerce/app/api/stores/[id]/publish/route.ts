import { z } from 'zod';
import { body, HttpError, json, route } from '@/lib/server/api';
import { getStore } from '@/lib/server/pipeline';
import { checkReadyToUpload, uploadToShopify } from '@/lib/server/shopify/publish';

export const maxDuration = 300;
type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async (_req, { params }) => json(checkReadyToUpload(await getStore((await params).id))));

const Input = z.object({ connectionId: z.string(), updatePolicies: z.boolean().default(false), approved: z.literal(true) });

/** Sube a Shopify SIN publicar. Requiere aprobación explícita (approved: true) desde la interfaz. */
export const POST = route<Ctx>(async (req, { params }) => {
  const data = await body(req, Input).catch(() => {
    throw new HttpError(400, 'Falta tu aprobación para subir la tienda a Shopify');
  });
  return json(await uploadToShopify((await params).id, { connectionId: data.connectionId, updatePolicies: data.updatePolicies }));
});
