import { generateOgImage, OG_SIZE } from '@/lib/og-image';
import { db } from '@/lib/db';

export const alt = 'Story — Womaniya';
export const size = OG_SIZE;
export const contentType = 'image/png';

// Cache the rendered PNG at the CDN for a day. Without this, every crawl,
// bot and repeated social share pays a full CPU render plus a blob re-fetch.
export const revalidate = 86400;

export default async function StoryOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;

  let page;
  try {
    page = await db.query.pages.findFirst({
      where: (p, { eq }) => eq(p.slug, slug),
    });
  } catch {
    /* fallback */
  }

  if (!page) {
    return await generateOgImage({ title: 'Story', variant: 'story' });
  }

  const coverImage =
    ((page.images as string[] | null) ?? [])[0] || page.hero_image_url || undefined;

  return await generateOgImage({
    title: page.title_en,
    subtitle: page.seo_description_en ?? undefined,
    badge: 'Story',
    imageUrl: coverImage,
    variant: 'story',
  });
}
