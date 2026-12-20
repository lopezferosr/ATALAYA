import { json } from '@/lib/server/api';
import { destroySession } from '@/lib/server/auth';

export async function POST() {
  await destroySession();
  return json({ ok: true });
}
