'use client';

import { useEffect, useRef, useState } from 'react';

/** Imagen que cambia a la ilustración si la web de origen no deja cargar la foto. */
export function FallbackImage({ src, fallback, alt, note, fallbackNote, className }: { src?: string; fallback: string; alt: string; note?: string; fallbackNote?: string; className?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(!src);
  // El fallo puede ocurrir antes de que React se active en la página.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  const label = failed ? fallbackNote : note;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={ref} src={failed ? fallback : src} alt={alt} className={className} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
      {label && <span className="preview-note">{label}</span>}
    </>
  );
}
