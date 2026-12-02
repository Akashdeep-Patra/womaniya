import { generateOgImage, OG_SIZE } from '@/lib/og-image';

export const alt = 'Stories — Womaniya';
export const size = OG_SIZE;
export const contentType = 'image/png';

// Cache the rendered PNG at the CDN for a day. Without this, every crawl,
// bot and repeated social share pays a full CPU render plus a blob re-fetch.
export const revalidate = 86400;

export default async function StoriesOgImage() {
  return await generateOgImage({
    title: 'Our Stories',
    subtitle: 'Heritage, artisans & narratives woven into every thread',
    badge: 'Stories',
    variant: 'story',
  });
}
