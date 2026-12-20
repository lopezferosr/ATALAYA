import 'server-only';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from './schema';
import { DDL, MIGRATIONS } from './ddl';

type DB = LibSQLDatabase<typeof schema>;

const g = globalThis as unknown as { __commerceDb?: { db: DB; client: Client; ready: Promise<void> } };

function init() {
  const url = process.env.DATABASE_URL || 'file:./data/commerce.db';
  if (url.startsWith('file:')) {
    const file = url.slice('file:'.length);
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  }
  const client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  const db = drizzle(client, { schema });
  const ready = (async () => {
    for (const stmt of DDL) await client.execute(stmt);
    for (const stmt of MIGRATIONS) {
      try {
        await client.execute(stmt);
      } catch (err) {
        if (!/duplicate column/i.test(String(err))) throw err;
      }
    }
  })();
  return { db, client, ready };
}

function instance() {
  if (!g.__commerceDb) g.__commerceDb = init();
  return g.__commerceDb;
}

/** Devuelve la base de datos lista (con el esquema aplicado). */
export async function getDb(): Promise<DB> {
  const inst = instance();
  await inst.ready;
  return inst.db;
}

export { schema };
