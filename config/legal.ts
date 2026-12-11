/**
 * Datos del responsable que aparecen en los textos legales.
 * Rellena `owner` y `email` (o las variables NEXT_PUBLIC_LEGAL_OWNER / NEXT_PUBLIC_LEGAL_EMAIL en Vercel)
 * antes de abrir Atalaya al público: el RGPD exige identificar al responsable y dar un contacto.
 */
export const LEGAL = {
  owner: process.env.NEXT_PUBLIC_LEGAL_OWNER || 'el titular de Atalaya',
  email: process.env.NEXT_PUBLIC_LEGAL_EMAIL || '',
  /** Contacto alternativo mientras no haya email */
  fallbackContact: 'https://github.com/lopezferosr/ATALAYA/issues',
  country: 'España',
  updated: '11 de diciembre de 2026',
} as const;

export const LEGAL_LINKS = [
  { href: '/legal/privacidad', label: 'Privacidad' },
  { href: '/legal/cookies', label: 'Cookies' },
  { href: '/legal/terminos', label: 'Términos de uso' },
  { href: '/legal/riesgo', label: 'Aviso de riesgo' },
] as const;
