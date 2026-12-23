import type { schema } from '@/lib/db/schema-client';
export type StoreRow = typeof schema.stores.$inferSelect;
