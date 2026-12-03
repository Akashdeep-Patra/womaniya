import { generateOgImage, OG_SIZE } from '@/lib/og-image';
import { getPublishedCategories } from '@/actions/categories';

export const alt = 'Shop — Womaniya';
export const size = OG_SIZE;
export const contentType = 'image/png';

// Cache the rendered PNG at the CDN for a day. Without this, every crawl,
// bot and repeated social share pays a full CPU render plus a blob re-fetch.
export const revalidate = 86400;

export default async function ShopOgImage() {
  const categories = await getPublishedCategories();
  const categoryLine = categories.length > 0
    ? categories.slice(0, 5).map(c => c.name_en).join(' · ')
    : 'Handwoven Heritage';

  return await generateOgImage({
    title: 'Shop Handlooms',
    subtitle: categoryLine,
    badge: 'Shop',
    variant: 'product',
  });
}
