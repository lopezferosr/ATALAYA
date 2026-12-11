'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Cliente de Supabase (sólo navegador). Se configura con dos variables públicas en Vercel:
 *   NEXT_PUBLIC_SUPABASE_URL                → https://xxxx.supabase.co
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY    → sb_publishable_… (o la antigua «anon key»)
 * Ambas son públicas por diseño: la seguridad la ponen las políticas RLS de la tabla.
 * Sin ellas, la app funciona igual pero sin inicio de sesión.
 */
const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const cloudConfigured = Boolean(URL && KEY);
export const googleLoginEnabled = process.env.NEXT_PUBLIC_SUPABASE_GOOGLE === '1';

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient | null {
  if (!cloudConfigured || typeof window === 'undefined') return null;
  client ??= createClient(URL, KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      // fuera del prefijo «atalaya:» para que la sesión nunca se sincronice ni entre en copias
      storageKey: 'sb-atalaya-auth',
    },
  });
  return client;
}
