import { generateOgImage, OG_SIZE } from '@/lib/og-image';
import { getSetting } from '@/actions/settings';

export const alt = 'Categories — Womaniya';
export const size = OG_SIZE;
export const contentType = 'image/png';

// Cache the rendered PNG at the CDN for a day. Without this, every crawl,
// bot and repeated social share pays a full CPU render plus a blob re-fetch.
export const revalidate = 86400;

export default async function CategoriesOgImage() {
  const subtitle = await getSetting('seo_og_subtitle') || 'Handwoven Heritage';

  return await generateOgImage({
    title: 'The Living Crafts',
    subtitle,
    badge: 'Categories',
    variant: 'category',
  });
}
