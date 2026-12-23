import { z } from 'zod';
import { eq } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { newId } from '@/lib/id';
import { body, json, route } from '@/lib/server/api';
import { aiAvailable, generateStructured } from '@/lib/server/ai';
import { getBusinessInfo } from '@/lib/server/settings';
import { SupportSchema } from '@/lib/generator/schemas';
import { supportPrompt, SYSTEM } from '@/lib/generator/prompts';
import { suggestReplyTemplate } from '@/lib/support';
import type { StoreContent } from '@/lib/types';

const Input = z.object({ message: z.string().min(3).max(4000), storeId: z.string().nullish() });

export const POST = route(async (req) => {
  const data = await body(req, Input);
  const db = await getDb();
  const biz = await getBusinessInfo();
  const store = data.storeId ? await db.query.stores.findFirst({ where: eq(schema.stores.id, data.storeId) }) : null;
  const content = store?.content as StoreContent | null | undefined;
  let result;
  if (await aiAvailable()) {
    const context = content
      ? `Tienda: ${store!.name}. Producto: ${content.product.title}. FAQ:\n${content.product.faq.map((f) => `- ${f.q}: ${f.a}`).join('\n')}\nPolítica de devoluciones: ${content.pages.returns.body.replace(/<[^>]+>/g, ' ').slice(0, 1500)}`
      : 'Sin tienda seleccionada.';
    const ai = await generateStructured(SupportSchema, SYSTEM, supportPrompt(data.message, context, biz), { effort: 'low', maxTokens: 4000 });
    result = { ...ai, origin: 'ia' as const };
  } else {
    result = { ...suggestReplyTemplate(data.message, biz, store?.name ?? 'nuestra tienda'), origin: 'plantilla' as const };
  }
  await db.insert(schema.supportReplies).values({ id: newId('r_'), storeId: data.storeId ?? null, customerMessage: data.message, intent: result.intent, suggestion: result.reply });
  return json(result);
});
