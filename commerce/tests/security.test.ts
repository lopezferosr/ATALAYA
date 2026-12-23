import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { sanitizeHtml } from '@/lib/sanitize';
import { decrypt, encrypt, hashPassword, mask, verifyPassword } from '@/lib/server/crypto';
import { assertPublicUrl } from '@/lib/server/safeFetch';
import { normalizeShop, verifyShopifyHmac } from '@/lib/server/shopify/auth';

describe('seguridad', () => {
  it('sanitiza HTML generado', () => {
    const out = sanitizeHtml('<p onclick="x()">Hola <a href="javascript:alert(1)">a</a><script>alert(1)</script><img src=x onerror=alert(1)></p>');
    expect(out).not.toMatch(/onclick|javascript:|<script|onerror/i);
    expect(out).toContain('Hola');
  });

  it('cifra y descifra credenciales', () => {
    const c = encrypt('shpss_secreto');
    expect(c).not.toContain('shpss_secreto');
    expect(decrypt(c)).toBe('shpss_secreto');
    expect(() => decrypt(c.slice(0, -2) + 'xx')).toThrow();
    expect(mask('sk-ant-1234567890abcd')).not.toContain('1234567890');
  });

  it('hash de contraseñas', async () => {
    const h = await hashPassword('una contraseña larga');
    expect(await verifyPassword('una contraseña larga', h)).toBe(true);
    expect(await verifyPassword('otra', h)).toBe(false);
  });

  it('bloquea URLs internas (SSRF)', async () => {
    for (const u of ['http://127.0.0.1/', 'http://10.0.0.5/x', 'http://169.254.169.254/latest', 'http://localhost:3000', 'file:///etc/passwd', 'http://[::1]/', 'http://user:pw@example.com']) {
      await expect(assertPublicUrl(u)).rejects.toThrow();
    }
  });

  it('valida dominios y firmas de Shopify', () => {
    expect(normalizeShop('https://Mi-Tienda.myshopify.com/admin')).toBe('mi-tienda.myshopify.com');
    expect(normalizeShop('mi-tienda')).toBe('mi-tienda.myshopify.com');
    expect(() => normalizeShop('evil.com')).toThrow();
    const params = new URLSearchParams({ code: 'abc', shop: 'mi-tienda.myshopify.com', state: 's', timestamp: '1' });
    const msg = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('&');
    params.set('hmac', createHmac('sha256', 'secreto').update(msg).digest('hex'));
    expect(verifyShopifyHmac(params, 'secreto')).toBe(true);
    expect(verifyShopifyHmac(params, 'otro')).toBe(false);
  });
});
