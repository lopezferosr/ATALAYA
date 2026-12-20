import 'server-only';
import { lookup } from 'node:dns/promises';
import net from 'node:net';

const MAX_BYTES = 4 * 1024 * 1024;
const TIMEOUT_MS = 15_000;
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export class FetchBlockedError extends Error {}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return (
      a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224
    );
  }
  const v = ip.toLowerCase();
  if (v === '::1' || v === '::') return true;
  if (v.startsWith('::ffff:')) return isPrivateIp(v.slice(7));
  return v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80') || v.startsWith('ff');
}

/** Comprueba que la URL es http(s) pública (evita que el servidor acceda a la red interna). */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new FetchBlockedError('La URL no es válida');
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new FetchBlockedError('Solo se admiten enlaces http(s)');
  if (url.username || url.password) throw new FetchBlockedError('La URL no puede llevar credenciales');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new FetchBlockedError('Dirección no permitida');
  const addrs = net.isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => []);
  if (!addrs.length) throw new FetchBlockedError(`No se pudo resolver ${host}`);
  if (addrs.some((a) => isPrivateIp(a.address))) throw new FetchBlockedError('Dirección de red privada no permitida');
  return url;
}

export interface SafeResponse {
  url: string;
  status: number;
  contentType: string;
  text: string;
}

/** fetch con límite de tamaño, tiempo y redirecciones verificadas una a una. */
export async function safeFetch(raw: string, init: { accept?: string } = {}): Promise<SafeResponse> {
  let current = raw;
  for (let hop = 0; hop < 5; hop++) {
    const url = await assertPublicUrl(current);
    const res = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        'user-agent': UA,
        accept: init.accept ?? 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
        'accept-language': 'es-ES,es;q=0.9,en;q=0.8',
      },
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      current = new URL(res.headers.get('location')!, url).toString();
      continue;
    }
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_BYTES) {
          await reader.cancel();
          break;
        }
        chunks.push(value);
      }
    }
    const text = new TextDecoder('utf-8').decode(Buffer.concat(chunks));
    return { url: url.toString(), status: res.status, contentType: res.headers.get('content-type') ?? '', text };
  }
  throw new FetchBlockedError('Demasiadas redirecciones');
}
