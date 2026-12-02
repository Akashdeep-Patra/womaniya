import { generateOgImage, OG_SIZE } from '@/lib/og-image';
import { db } from '@/lib/db';

export const alt = 'Collection — Womaniya';
export const size = OG_SIZE;
export const contentType = 'image/png';

// Cache the rendered PNG at the CDN for a day. Without this, every crawl,
// bot and repeated social share pays a full CPU render plus a blob re-fetch.
export const revalidate = 86400;

export default async function CollectionOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;

  let collection;
  try {
    collection = await db.query.collections.findFirst({
      where: (c, { eq }) => eq(c.slug, slug),
    });
  } catch {
    /* fallback */
  }

  if (!collection) {
    return await generateOgImage({ title: 'Collection', variant: 'collection' });
  }

  const images = (collection.carousel_images as string[] | null) ?? [];

  return await generateOgImage({
    title: collection.name_en,
    subtitle: collection.description_en ?? undefined,
    badge: 'Collection',
    imageUrl: images[0] ?? undefined,
    variant: 'collection',
  });
}
