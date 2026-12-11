import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/config/brand';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages: [string, number][] = [
    ['/', 1], ['/app', 0.9], ['/directo', 0.6],
    ['/legal/privacidad', 0.2], ['/legal/cookies', 0.2], ['/legal/terminos', 0.2], ['/legal/riesgo', 0.2],
  ];
  return pages.map(([path, priority]) => ({ url: `${SITE_URL}${path}`, changeFrequency: path === '/' ? 'weekly' : 'monthly', priority }));
}
