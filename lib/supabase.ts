'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Cliente de Supabase (sólo navegador). Se configura con dos variables públicas en Vercel:
 *   NEXT_PUBLIC_SUPABASE_URL                → https://xxxx.supabase.co
 *   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY    → sb_publishable_… (o la antigua «anon key»)
 * Ambas son públicas por diseño: la seguridad la ponen las políticas RLS de la tabla.
 * Si no están, se usa el proyecto de Atalaya de abajo.
 */
// Proyecto de Supabase de Atalaya. La URL y la publishable key son públicas por diseño (viajan
// igualmente en el JavaScript del navegador); la seguridad la ponen las políticas RLS de user_data.
// Las variables de entorno, si existen, tienen prioridad (p. ej. para apuntar a otro proyecto).
const DEFAULT_URL = 'https://sjwfqqsvifrwsyyaexeh.supabase.co';
const DEFAULT_KEY = 'sb_publishable_ZnIROAt28D3Wy9x4okql2w_txWaUIz7';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || DEFAULT_KEY;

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
