import { z } from 'zod';
import { desc } from 'drizzle-orm';
import { getDb, schema } from '@/lib/db';
import { body, json, route } from '@/lib/server/api';
import {
  getBusinessInfo, getCostDefaults, getPreferences, secretStatus, setBusinessInfo, setCostDefaults, setPreferences, setSecret, SECRET_KEYS, type SecretKey,
} from '@/lib/server/settings';
import { BusinessSchema, CostsSchema, PreferencesSchema } from '@/lib/validation';
import { SHOPIFY_SCOPES } from '@/lib/server/shopify/auth';

export const GET = route(async (req) => {
  const db = await getDb();
  const connections = await db.select().from(schema.shopifyConnections).orderBy(desc(schema.shopifyConnections.createdAt));
  const origin = process.env.APP_URL || new URL(req.url).origin;
  return json({
    business: await getBusinessInfo(),
    costs: await getCostDefaults(),
    preferences: await getPreferences(),
    secrets: await secretStatus(),
    connections: connections.map((c) => ({ id: c.id, shopDomain: c.shopDomain, shopName: c.shopName, authType: c.authType, scopes: c.scopes, currency: c.currency, updatedAt: c.updatedAt })),
    shopify: { redirectUri: `${origin}/api/shopify/callback`, appUrl: origin, scopes: SHOPIFY_SCOPES },
  });
});

const Input = z.object({
  business: BusinessSchema.optional(),
  costs: CostsSchema.optional(),
  preferences: PreferencesSchema.optional(),
  secrets: z.record(z.enum(Object.keys(SECRET_KEYS) as [SecretKey, ...SecretKey[]]), z.string().max(500).nullable()).optional(),
});

export const PUT = route(async (req) => {
  const data = await body(req, Input);
  if (data.business) await setBusinessInfo(data.business);
  if (data.costs) await setCostDefaults(data.costs);
  if (data.preferences) await setPreferences(data.preferences);
  for (const [k, v] of Object.entries(data.secrets ?? {})) await setSecret(k as SecretKey, v);
  return json({ ok: true, secrets: await secretStatus() });
});
