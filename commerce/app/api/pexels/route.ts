import { HttpError, json, route } from '@/lib/server/api';
import { getSecret } from '@/lib/server/settings';

/** Búsqueda de fotos de stock con licencia de uso comercial (Pexels). */
export const GET = route(async (req) => {
  const q = new URL(req.url).searchParams.get('q')?.trim();
  if (!q) throw new HttpError(400, 'Escribe qué buscar');
  const key = await getSecret('pexelsApiKey');
  if (!key) throw new HttpError(400, 'Añade tu clave de Pexels en Integraciones para buscar fotos con licencia.');
  const res = await fetch(`https://api.pexels.com/v1/search?query=${encodeURIComponent(q)}&per_page=18&orientation=square`, {
    headers: { authorization: key },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new HttpError(502, `Pexels respondió ${res.status}`);
  const data = (await res.json()) as { photos: { id: number; url: string; alt: string; photographer: string; photographer_url: string; src: { large2x: string; medium: string } }[] };
  return json(
    data.photos.map((p) => ({ id: p.id, url: p.src.large2x, thumb: p.src.medium, alt: p.alt, credit: `Foto de ${p.photographer} en Pexels`, page: p.url })),
  );
});
