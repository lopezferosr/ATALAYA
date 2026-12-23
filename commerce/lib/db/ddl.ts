/** Esquema SQL idempotente: se aplica al arrancar (CREATE TABLE IF NOT EXISTS). */
export const DDL = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password_hash TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, secret INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS shopify_connections (id TEXT PRIMARY KEY, shop_domain TEXT NOT NULL UNIQUE, auth_type TEXT NOT NULL, access_token_enc TEXT, token_expires_at TEXT, scopes TEXT, shop_name TEXT, currency TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS stores (id TEXT PRIMARY KEY, name TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'borrador', source_url TEXT NOT NULL, product TEXT, research TEXT, brand TEXT, content TEXT, pricing TEXT, marketing TEXT, missing TEXT, supplier_id TEXT, connection_id TEXT, shopify_product_id TEXT, shopify_theme_id TEXT, shopify_page_ids TEXT, published_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS tasks (id TEXT PRIMARY KEY, store_id TEXT, type TEXT NOT NULL, status TEXT NOT NULL, message TEXT NOT NULL, detail TEXT, started_at TEXT NOT NULL, finished_at TEXT)`,
  `CREATE INDEX IF NOT EXISTS tasks_started ON tasks (started_at DESC)`,
  `CREATE TABLE IF NOT EXISTS suppliers (id TEXT PRIMARY KEY, name TEXT NOT NULL, contact_name TEXT, email TEXT, phone TEXT, website TEXT, country TEXT, lead_time_days INTEGER, shipping_days INTEGER, min_order_qty INTEGER, rating INTEGER, notes TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS expenses (id TEXT PRIMARY KEY, store_id TEXT, category TEXT NOT NULL, description TEXT, amount REAL NOT NULL, date TEXT NOT NULL, recurring INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, connection_id TEXT NOT NULL, store_id TEXT, name TEXT NOT NULL, created_at TEXT NOT NULL, currency TEXT NOT NULL, total REAL NOT NULL, subtotal REAL NOT NULL, shipping REAL NOT NULL, taxes REAL NOT NULL, discounts REAL NOT NULL, refunded REAL NOT NULL DEFAULT 0, items_count INTEGER NOT NULL, financial_status TEXT, fulfillment_status TEXT, line_items TEXT, synced_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS orders_created ON orders (created_at DESC)`,
  `CREATE TABLE IF NOT EXISTS support_replies (id TEXT PRIMARY KEY, store_id TEXT, customer_message TEXT NOT NULL, intent TEXT, suggestion TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS uploads (id TEXT PRIMARY KEY, store_id TEXT, filename TEXT NOT NULL, mime_type TEXT NOT NULL, size INTEGER NOT NULL, path TEXT NOT NULL, created_at TEXT NOT NULL)`,
];

/** Columnas añadidas después de la primera versión. Se aplican una vez; si ya existen, el error se ignora. */
export const MIGRATIONS = [
  `ALTER TABLE stores ADD COLUMN launch TEXT`,
  `ALTER TABLE orders ADD COLUMN channel TEXT`,
  `ALTER TABLE orders ADD COLUMN utm_campaign TEXT`,
  `ALTER TABLE expenses ADD COLUMN channel TEXT`,
];
