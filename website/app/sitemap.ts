import type { MetadataRoute } from 'next';
import { SITE_URL } from './content';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: 'weekly', priority: 1.0 },
    { url: `${SITE_URL}/pl/`, changeFrequency: 'weekly', priority: 0.9 },
  ];
}
