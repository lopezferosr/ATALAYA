import { BRAND, LOGO_PATHS } from '@/config/brand';

/** Símbolo de Atalaya. `tile` lo dibuja sobre el cuadrado redondeado de los iconos. */
export function LogoMark({ size = 24, tile = false, className }: { size?: number; tile?: boolean; className?: string }) {
  const { peak, bar, eye } = LOGO_PATHS;
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" className={className} aria-hidden>
      {tile && <rect width="512" height="512" rx="112" fill={BRAND.colors.bg} />}
      <polyline
        points={peak}
        fill="none"
        stroke={tile ? BRAND.colors.ink : 'currentColor'}
        strokeWidth={tile ? 40 : 48}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line {...bar} stroke={BRAND.colors.accent} strokeWidth={tile ? 30 : 36} strokeLinecap="round" />
      <circle {...eye} r={tile ? eye.r : 32} fill={BRAND.colors.accent} />
    </svg>
  );
}

/** Símbolo + nombre */
export function Logo({ size = 22, className = '' }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      <span className="font-semibold tracking-tight" style={{ fontSize: size * 0.78 }}>
        atalaya
      </span>
    </span>
  );
}
