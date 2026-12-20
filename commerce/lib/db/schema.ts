import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';
import type { ProductData, Research, Brand, StoreContent, Pricing, Marketing, StoreStatus } from '@/lib/types';

const now = () => new Date().toISOString();

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(now),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(), // hash SHA-256 del token de la cookie
  userId: text('user_id').notNull(),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(now),
});

/** Ajustes clave/valor. Los secretos se guardan cifrados (AES-256-GCM) con `secret = 1`. */
export const settings = sqliteTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  secret: integer('secret', { mode: 'boolean' }).notNull().default(false),
  updatedAt: text('updated_at').notNull().$defaultFn(now),
});

export const shopifyConnections = sqliteTable('shopify_connections', {
  id: text('id').primaryKey(),
  shopDomain: text('shop_domain').notNull().unique(),
  authType: text('auth_type', { enum: ['oauth', 'client_credentials'] }).notNull(),
  accessTokenEnc: text('access_token_enc'),
  tokenExpiresAt: text('token_expires_at'),
  scopes: text('scopes'),
  shopName: text('shop_name'),
  currency: text('currency'),
  createdAt: text('created_at').notNull().$defaultFn(now),
  updatedAt: text('updated_at').notNull().$defaultFn(now),
});

export const stores = sqliteTable('stores', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  status: text('status').$type<StoreStatus>().notNull().default('borrador'),
  sourceUrl: text('source_url').notNull(),
  product: text('product', { mode: 'json' }).$type<ProductData>(),
  research: text('research', { mode: 'json' }).$type<Research>(),
  brand: text('brand', { mode: 'json' }).$type<Brand>(),
  content: text('content', { mode: 'json' }).$type<StoreContent>(),
  pricing: text('pricing', { mode: 'json' }).$type<Pricing>(),
  marketing: text('marketing', { mode: 'json' }).$type<Marketing>(),
  missing: text('missing', { mode: 'json' }).$type<string[]>(),
  supplierId: text('supplier_id'),
  connectionId: text('connection_id'),
  shopifyProductId: text('shopify_product_id'),
  shopifyThemeId: text('shopify_theme_id'),
  shopifyPageIds: text('shopify_page_ids', { mode: 'json' }).$type<Record<string, string>>(),
  publishedAt: text('published_at'),
  /** Lista de lanzamiento: pasos que marcas a mano (los automáticos se calculan). */
  launch: text('launch', { mode: 'json' }).$type<Record<string, boolean>>(),
  createdAt: text('created_at').notNull().$defaultFn(now),
  updatedAt: text('updated_at').notNull().$defaultFn(now),
});

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  storeId: text('store_id'),
  type: text('type').notNull(),
  status: text('status', { enum: ['en_curso', 'completada', 'error', 'cancelada'] }).notNull(),
  message: text('message').notNull(),
  detail: text('detail', { mode: 'json' }).$type<Record<string, unknown>>(),
  startedAt: text('started_at').notNull().$defaultFn(now),
  finishedAt: text('finished_at'),
});

export const suppliers = sqliteTable('suppliers', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  contactName: text('contact_name'),
  email: text('email'),
  phone: text('phone'),
  website: text('website'),
  country: text('country'),
  leadTimeDays: integer('lead_time_days'),
  shippingDays: integer('shipping_days'),
  minOrderQty: integer('min_order_qty'),
  rating: integer('rating'),
  notes: text('notes'),
  createdAt: text('created_at').notNull().$defaultFn(now),
});

export const expenses = sqliteTable('expenses', {
  id: text('id').primaryKey(),
  storeId: text('store_id'),
  category: text('category').notNull(),
  description: text('description'),
  amount: real('amount').notNull(),
  date: text('date').notNull(),
  recurring: integer('recurring', { mode: 'boolean' }).notNull().default(false),
  /** Para gastos de publicidad: canal donde se gastó. */
  channel: text('channel'),
  createdAt: text('created_at').notNull().$defaultFn(now),
});

/** Pedidos sincronizados desde Shopify (datos reales). Sin datos personales del cliente. */
export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(), // gid de Shopify
  connectionId: text('connection_id').notNull(),
  storeId: text('store_id'),
  name: text('name').notNull(),
  createdAt: text('created_at').notNull(),
  currency: text('currency').notNull(),
  total: real('total').notNull(),
  subtotal: real('subtotal').notNull(),
  shipping: real('shipping').notNull(),
  taxes: real('taxes').notNull(),
  discounts: real('discounts').notNull(),
  refunded: real('refunded').notNull().default(0),
  itemsCount: integer('items_count').notNull(),
  financialStatus: text('financial_status'),
  fulfillmentStatus: text('fulfillment_status'),
  /** Canal de la última visita antes de comprar (tiktok, instagram, facebook, google, email, directo, otros). */
  channel: text('channel'),
  utmCampaign: text('utm_campaign'),
  lineItems: text('line_items', { mode: 'json' }).$type<{ title: string; quantity: number; sku?: string | null; productId?: string | null }[]>(),
  syncedAt: text('synced_at').notNull().$defaultFn(now),
});

export const supportReplies = sqliteTable('support_replies', {
  id: text('id').primaryKey(),
  storeId: text('store_id'),
  customerMessage: text('customer_message').notNull(),
  intent: text('intent'),
  suggestion: text('suggestion').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(now),
});

export const uploads = sqliteTable('uploads', {
  id: text('id').primaryKey(),
  storeId: text('store_id'),
  filename: text('filename').notNull(),
  mimeType: text('mime_type').notNull(),
  size: integer('size').notNull(),
  path: text('path').notNull(),
  createdAt: text('created_at').notNull().$defaultFn(now),
});
