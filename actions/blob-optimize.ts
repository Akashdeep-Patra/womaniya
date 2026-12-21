'use server';

import { auth } from '@/auth';
import { del, head, put } from '@vercel/blob';
import { getBlobToken } from '@/lib/blob-token';
import { db } from '@/lib/db';
import { products, productImages, categories, collections, banners, pages, testimonials, mediaAssets } from '@/db/schema';
import { sql } from 'drizzle-orm';
import { logger } from '@/lib/logger';
import { isAllowedBlobUrl, isOptimizedImage, isWebpBytes, toWebp } from '@/lib/webp';

/**
 * Returns all unique blob URLs referenced anywhere in the DB,
 * so the client can decide which ones need recompression.
 */
export async function getAllBlobUrls(): Promise<{ url: string; table: string; column: string; id: number }[]> {
  const session = await auth();
  if (!session) throw new Error('Unauthorized');

  const refs: { url: string; table: string; column: string; id: number }[] = [];

  const prods = await db.select({ id: products.id, url: products.image_url }).from(products);
  for (const p of prods) {
    if (p.url) refs.push({ url: p.url, table: 'products', column: 'image_url', id: p.id });
  }

  const pImgs = await db.select({ id: productImages.id, url: productImages.image_url }).from(productImages);
  for (const pi of pImgs) {
    if (pi.url) refs.push({ url: pi.url, table: 'product_images', column: 'image_url', id: pi.id });
  }

  const cats = await db.select({ id: categories.id, hero: categories.hero_image_url, carousel: categories.carousel_images }).from(categories);
  for (const c of cats) {
    if (c.hero) refs.push({ url: c.hero, table: 'categories', column: 'hero_image_url', id: c.id });
    if (c.carousel && Array.isArray(c.carousel)) {
      for (const url of c.carousel) {
        refs.push({ url, table: 'categories', column: 'carousel_images', id: c.id });
      }
    }
  }

  const colls = await db.select({ id: collections.id, hero: collections.hero_image_url, carousel: collections.carousel_images }).from(collections);
  for (const c of colls) {
    if (c.hero) refs.push({ url: c.hero, table: 'collections', column: 'hero_image_url', id: c.id });
    if (c.carousel && Array.isArray(c.carousel)) {
      for (const url of c.carousel) {
        refs.push({ url, table: 'collections', column: 'carousel_images', id: c.id });
      }
    }
  }

  const bnrs = await db.select({ id: banners.id, url: banners.image_url, mobile: banners.image_url_mobile, images: banners.images }).from(banners);
  for (const b of bnrs) {
    if (b.url) refs.push({ url: b.url, table: 'banners', column: 'image_url', id: b.id });
    if (b.mobile) refs.push({ url: b.mobile, table: 'banners', column: 'image_url_mobile', id: b.id });
    if (b.images && Array.isArray(b.images)) {
      for (const url of b.images) {
        refs.push({ url, table: 'banners', column: 'images', id: b.id });
      }
    }
  }

  const pgs = await db.select({ id: pages.id, hero: pages.hero_image_url, images: pages.images }).from(pages);
  for (const p of pgs) {
    if (p.hero) refs.push({ url: p.hero, table: 'pages', column: 'hero_image_url', id: p.id });
    if (p.images && Array.isArray(p.images)) {
      for (const url of p.images) {
        refs.push({ url, table: 'pages', column: 'images', id: p.id });
      }
    }
  }

  const tests = await db.select({ id: testimonials.id, url: testimonials.author_image_url }).from(testimonials);
  for (const t of tests) {
    if (t.url) refs.push({ url: t.url, table: 'testimonials', column: 'author_image_url', id: t.id });
  }

  return refs;
}

/**
 * Swap a single old blob URL with a new (recompressed) one across all DB tables.
 *
 * SAFETY GUARANTEES:
 * 1. Verifies the new blob actually exists before touching any DB records
 * 2. Performs all DB swaps first, only deletes old blob after ALL succeed
 * 3. If any DB swap fails, stops immediately — old blob is preserved
 * 4. Old blob deletion failure is non-fatal (logged but not thrown)
 */
export async function swapBlobUrl(
  oldUrl: string,
  newUrl: string,
  newSizeBytes?: number,
  newFilename?: string,
): Promise<{ updated: number }> {
  const session = await auth();
  if (!session) throw new Error('Unauthorized');
  if (!isAllowedBlobUrl(oldUrl) || !isAllowedBlobUrl(newUrl)) {
    throw new Error('Invalid blob URL');
  }
  if (oldUrl === newUrl) return { updated: 0 };

  // SAFETY: Verify the new blob actually exists before changing any DB records
  try {
    await head(newUrl, { token: getBlobToken() });
  } catch {
    throw new Error(`New blob not found at ${newUrl} — aborting swap to protect existing references`);
  }

  const like = '%' + oldUrl + '%';
  let updated = 0;

  // One atomic statement. Each table is updated by exactly one CTE, so no row
  // is written twice (two updates on the same row would drop one change).
  // Every column that can hold an image URL is covered.
  try {
    const result = (await db.execute(sql`
      WITH
        u_products AS (
          UPDATE products SET image_url = ${newUrl} WHERE image_url = ${oldUrl} RETURNING 1
        ),
        u_product_images AS (
          UPDATE product_images SET image_url = ${newUrl} WHERE image_url = ${oldUrl} RETURNING 1
        ),
        u_categories AS (
          UPDATE categories SET
            hero_image_url = CASE WHEN hero_image_url = ${oldUrl} THEN ${newUrl} ELSE hero_image_url END,
            carousel_images = CASE WHEN carousel_images::text LIKE ${like}
              THEN replace(carousel_images::text, ${oldUrl}, ${newUrl})::jsonb ELSE carousel_images END
          WHERE hero_image_url = ${oldUrl} OR carousel_images::text LIKE ${like}
          RETURNING 1
        ),
        u_collections AS (
          UPDATE collections SET
            hero_image_url = CASE WHEN hero_image_url = ${oldUrl} THEN ${newUrl} ELSE hero_image_url END,
            carousel_images = CASE WHEN carousel_images::text LIKE ${like}
              THEN replace(carousel_images::text, ${oldUrl}, ${newUrl})::jsonb ELSE carousel_images END
          WHERE hero_image_url = ${oldUrl} OR carousel_images::text LIKE ${like}
          RETURNING 1
        ),
        u_banners AS (
          UPDATE banners SET
            image_url = CASE WHEN image_url = ${oldUrl} THEN ${newUrl} ELSE image_url END,
            image_url_mobile = CASE WHEN image_url_mobile = ${oldUrl} THEN ${newUrl} ELSE image_url_mobile END,
            images = CASE WHEN images::text LIKE ${like}
              THEN replace(images::text, ${oldUrl}, ${newUrl})::jsonb ELSE images END
          WHERE image_url = ${oldUrl} OR image_url_mobile = ${oldUrl} OR images::text LIKE ${like}
          RETURNING 1
        ),
        u_pages AS (
          UPDATE pages SET
            hero_image_url = CASE WHEN hero_image_url = ${oldUrl} THEN ${newUrl} ELSE hero_image_url END,
            images = CASE WHEN images::text LIKE ${like}
              THEN replace(images::text, ${oldUrl}, ${newUrl})::jsonb ELSE images END
          WHERE hero_image_url = ${oldUrl} OR images::text LIKE ${like}
          RETURNING 1
        ),
        u_testimonials AS (
          UPDATE testimonials SET author_image_url = ${newUrl} WHERE author_image_url = ${oldUrl} RETURNING 1
        ),
        u_page_sections AS (
          UPDATE page_sections
          SET content_json = replace(content_json::text, ${oldUrl}, ${newUrl})::jsonb
          WHERE content_json::text LIKE ${like}
          RETURNING 1
        ),
        u_media_assets AS (
          UPDATE media_assets SET
            url = ${newUrl},
            mime_type = 'image/webp',
            filename = COALESCE(${newFilename ?? null}::text, filename),
            size_bytes = COALESCE(${newSizeBytes ?? null}::integer, size_bytes)
          WHERE url = ${oldUrl} RETURNING 1
        )
      SELECT
        (SELECT count(*) FROM u_products) +
        (SELECT count(*) FROM u_product_images) +
        (SELECT count(*) FROM u_categories) +
        (SELECT count(*) FROM u_collections) +
        (SELECT count(*) FROM u_banners) +
        (SELECT count(*) FROM u_pages) +
        (SELECT count(*) FROM u_testimonials) +
        (SELECT count(*) FROM u_page_sections) +
        (SELECT count(*) FROM u_media_assets) AS updated
    `)) as unknown as { rows?: { updated?: string | number }[] };
    updated = Number(result.rows?.[0]?.updated ?? 0);
  } catch (dbError) {
    logger.error('Blob swap DB update failed — old blob preserved', { oldUrl: oldUrl.slice(-40), newUrl: newUrl.slice(-40), error: dbError });
    throw new Error('Failed to update database references — original images are safe');
  }

  // SAFETY: Only delete the old blob AFTER the DB update succeeded.
  try {
    await del(oldUrl, { token: getBlobToken() });
  } catch (e) {
    logger.warn('Failed to delete old blob after successful swap — will be cleaned up by cron', { oldUrl, error: e });
  }

  logger.info('Blob URL swapped successfully', { oldUrl: oldUrl.slice(-40), newUrl: newUrl.slice(-40), updated });

  return { updated };
}

/**
 * Re-encode a blob to real WebP on the server, store the new file, swap every
 * DB reference and delete the old blob. Also fixes files that are PNG/JPEG data
 * with a ".webp" name.
 */
export async function optimizeBlobToWebp(oldUrl: string): Promise<{
  url: string;
  sizeBytes: number;
  savedBytes: number;
  skipped: boolean;
}> {
  const session = await auth();
  if (!session) throw new Error('Unauthorized');
  if (!isAllowedBlobUrl(oldUrl)) throw new Error('Invalid blob URL');

  const response = await fetch(oldUrl, {
    cache: 'no-store',
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error('Could not download image');

  const original = Buffer.from(await response.arrayBuffer());
  const originalSize = original.length;
  if (originalSize === 0) throw new Error('Empty image file');

  if (await isOptimizedImage(original)) {
    return { url: oldUrl, sizeBytes: originalSize, savedBytes: 0, skipped: true };
  }

  const converted = await toWebp(original);
  if (isWebpBytes(original) && converted.length >= originalSize) {
    return { url: oldUrl, sizeBytes: originalSize, savedBytes: 0, skipped: true };
  }

  const oldName = oldUrl.split('/').pop() || 'image.webp';
  const baseName = oldName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9.-]/g, '_') || 'image';
  const blobPath = `optimized/${Date.now()}-${baseName}.webp`;

  const newBlob = await put(blobPath, converted, {
    access: 'public',
    contentType: 'image/webp',
    token: getBlobToken(),
    addRandomSuffix: false,
  });

  await swapBlobUrl(oldUrl, newBlob.url, converted.length, newBlob.pathname);

  return {
    url: newBlob.url,
    sizeBytes: converted.length,
    savedBytes: Math.max(0, originalSize - converted.length),
    skipped: false,
  };
}
