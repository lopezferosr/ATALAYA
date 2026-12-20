import { buildIconSvg } from '@/lib/brandkit';
import { HttpError, route } from '@/lib/server/api';
import { getStore } from '@/lib/server/pipeline';
import type { Brand } from '@/lib/types';

export const GET = route<{ params: Promise<{ id: string }> }>(async (req, { params }) => {
  const store = await getStore((await params).id);
  const brand = store.brand as Brand | null;
  if (!brand) throw new HttpError(404, 'Sin marca');
  const icon = new URL(req.url).searchParams.get('tipo') === 'icono';
  const svg = icon ? buildIconSvg(brand) : brand.logo.svg;
  const name = brand.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return new Response(svg, {
    headers: { 'content-type': 'image/svg+xml', 'content-disposition': `attachment; filename="${name}-${icon ? 'icono' : 'logo'}.svg"` },
  });
});
