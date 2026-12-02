import { generateOgImage, OG_SIZE } from '@/lib/og-image';

export const alt = 'Collections — Womaniya';
export const size = OG_SIZE;
export const contentType = 'image/png';

// Cache the rendered PNG at the CDN for a day. Without this, every crawl,
// bot and repeated social share pays a full CPU render plus a blob re-fetch.
export const revalidate = 86400;

export default async function CollectionsOgImage() {
  return await generateOgImage({
    title: 'Our Collections',
    subtitle: 'Curated stories woven in thread',
    badge: 'Collections',
    variant: 'collection',
  });
}
