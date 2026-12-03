import { generateOgImage, OG_SIZE } from '@/lib/og-image';
import { getProductBySlug } from '@/actions/products';

export const alt = 'Product — Womaniya';
export const size = OG_SIZE;
export const contentType = 'image/png';

// Cache the rendered PNG at the CDN for a day. Without this, every crawl,
// bot and repeated social share pays a full CPU render plus a blob re-fetch.
export const revalidate = 86400;

export default async function ProductOgImage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { slug } = await params;

  let product;
  try {
    product = await getProductBySlug(slug);
  } catch {
    /* fallback */
  }

  if (!product) {
    return await generateOgImage({ title: 'Product Not Found', variant: 'product' });
  }

  return await generateOgImage({
    title: product.name_en,
    subtitle: product.description_en ?? undefined,
    badge: product.category ?? undefined,
    imageUrl: product.image_url,
    variant: 'product',
    price: `Rs. ${Number(product.price).toLocaleString('en-IN')}`,
  });
}
