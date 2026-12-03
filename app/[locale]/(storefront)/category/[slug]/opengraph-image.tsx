import { generateOgImage, OG_SIZE } from '@/lib/og-image';
import { db } from '@/lib/db';

export const alt = 'Category — Womaniya';
export const size = OG_SIZE;
export const contentType = 'image/png';

// Cache the rendered PNG at the CDN for a day. Without this, every crawl,
// bot and repeated social share pays a full CPU render plus a blob re-fetch.
export const revalidate = 86400;

export default async function CategoryOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;

  let category;
  try {
    category = await db.query.categories.findFirst({
      where: (c, { eq }) => eq(c.slug, slug),
    });
  } catch {
    /* fallback */
  }

  if (!category) {
    return await generateOgImage({ title: 'Category', variant: 'category' });
  }

  const images = (category.carousel_images as string[] | null) ?? [];

  return await generateOgImage({
    title: category.name_en,
    subtitle: category.description_en ?? undefined,
    badge: 'Category',
    imageUrl: images[0] ?? undefined,
    variant: 'category',
  });
}
