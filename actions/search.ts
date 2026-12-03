'use server';

import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import {
  products,
  collections,
  categories,
  pages,
  campaigns,
} from '@/db/schema';
import { ilike, or, sql } from 'drizzle-orm';

export interface SearchResult {
  type: 'product' | 'collection' | 'category' | 'page' | 'campaign';
  id: number;
  slug: string;
  title: string;
  description?: string;
  image_url?: string;
  matchPercentage: number;
  url: string;
}

interface SearchOptions {
  query: string;
  locale: string;
  limit?: number;
}

const SEARCH_LIMIT = 10;
const FALLBACK_IMAGE = '/instagram/2026-01-30_12-28-39_UTC_5.jpg';
const PER_TABLE_LIMIT = 5;

function scoreText(text: string | null | undefined, q: string): number {
  if (!text) return 0;
  const t = text.toLowerCase();
  const qq = q.toLowerCase();
  if (t === qq) return 100;
  if (t.startsWith(qq)) return 92;
  const idx = t.indexOf(qq);
  if (idx >= 0) return Math.max(55, 82 - Math.min(idx, 20));
  // fuzzy-ish: reward shared leading characters
  let shared = 0;
  for (let i = 0; i < Math.min(t.length, qq.length); i++) {
    if (t[i] === qq[i]) shared++;
    else break;
  }
  return shared > 2 ? 40 + shared * 4 : 30;
}

function bestScore(title: string | null | undefined, description: string | null | undefined, q: string): number {
  return Math.max(scoreText(title, q), scoreText(description, q) - 8);
}

/** First usable media URL, so a result never renders without an image. */
function resolveImage(...candidates: (string | null | undefined)[]): string {
  for (const candidate of candidates) {
    const value = typeof candidate === 'string' ? candidate.trim() : '';
    if (value && value !== 'null' && value !== 'undefined') return value;
  }
  return FALLBACK_IMAGE;
}

export async function searchContent(opts: SearchOptions): Promise<SearchResult[]> {
  const { query, locale, limit = SEARCH_LIMIT } = opts;
  const trimmed = query.trim();
  if (!trimmed) return [];

  // Minimum query length — avoid expensive searches for 1-2 character queries
  if (trimmed.length < 3) return [];

  const searchTerm = `%${trimmed}%`;
  const isBn = locale === 'bn';

  const [productRows, collectionRows, categoryRows, pageRows, campaignRows] =
    await Promise.all([
      db
        .select({
          id: products.id,
          slug: products.slug,
          title: isBn ? products.name_bn : products.name_en,
          description: isBn ? products.description_bn : products.description_en,
          image_url: sql<string | null>`coalesce(
            nullif(${products.image_url}, ''),
            (
              select pi.image_url from product_images pi
              where pi.product_id = ${sql.raw('"products"."id"')} and coalesce(pi.image_url, '') <> ''
              order by pi.is_primary desc, pi.sort_order asc, pi.id asc
              limit 1
            )
          )`,
        })
        .from(products)
        .where(
          or(
            ilike(products.name_en, searchTerm),
            ilike(products.name_bn, searchTerm),
            ilike(products.description_en, searchTerm),
            ilike(products.description_bn, searchTerm)
          )
        )
        .limit(PER_TABLE_LIMIT),

      db
        .select({
          id: collections.id,
          slug: collections.slug,
          title: isBn ? collections.name_bn : collections.name_en,
          description: isBn ? collections.description_bn : collections.description_en,
          image_url: sql<string | null>`coalesce(
            nullif(${collections.hero_image_url}, ''),
            nullif(${collections.carousel_images}->>0, ''),
            (
              select p.image_url from products p
              join collection_products cp on cp.product_id = p.id
              where cp.collection_id = ${sql.raw('"collections"."id"')} and coalesce(p.image_url, '') <> ''
              order by cp.sort_order asc, p.id asc
              limit 1
            ),
            (
              select b.image_url from banners b
              where b.collection_id = ${sql.raw('"collections"."id"')} and coalesce(b.image_url, '') <> ''
              order by b.sort_order asc, b.id asc
              limit 1
            ),
            (
              select b.images->>0 from banners b
              where b.collection_id = ${sql.raw('"collections"."id"')} and coalesce(b.images->>0, '') <> ''
              order by b.sort_order asc, b.id asc
              limit 1
            )
          )`,
          carousel_images: collections.carousel_images,
        })
        .from(collections)
        .where(
          or(
            ilike(collections.name_en, searchTerm),
            ilike(collections.name_bn, searchTerm),
            ilike(collections.description_en, searchTerm),
            ilike(collections.description_bn, searchTerm)
          )
        )
        .limit(PER_TABLE_LIMIT),

      db
        .select({
          id: categories.id,
          slug: categories.slug,
          title: isBn ? categories.name_bn : categories.name_en,
          description: isBn ? categories.description_bn : categories.description_en,
          image_url: sql<string | null>`coalesce(
            nullif(${categories.hero_image_url}, ''),
            nullif(${categories.carousel_images}->>0, ''),
            (
              select p.image_url from products p
              where p.category_id = ${sql.raw('"categories"."id"')} and coalesce(p.image_url, '') <> ''
              order by p.id asc
              limit 1
            ),
            (
              select b.image_url from banners b
              where b.category_id = ${sql.raw('"categories"."id"')} and coalesce(b.image_url, '') <> ''
              order by b.sort_order asc, b.id asc
              limit 1
            ),
            (
              select b.images->>0 from banners b
              where b.category_id = ${sql.raw('"categories"."id"')} and coalesce(b.images->>0, '') <> ''
              order by b.sort_order asc, b.id asc
              limit 1
            )
          )`,
          carousel_images: categories.carousel_images,
        })
        .from(categories)
        .where(
          or(
            ilike(categories.name_en, searchTerm),
            ilike(categories.name_bn, searchTerm),
            ilike(categories.description_en, searchTerm),
            ilike(categories.description_bn, searchTerm)
          )
        )
        .limit(PER_TABLE_LIMIT),

      db
        .select({
          id: pages.id,
          slug: pages.slug,
          title: isBn ? pages.title_bn : pages.title_en,
          // Page media lives in three places: the page hero, its image list, and
          // the media inside its content sections (hero/image_text/gallery).
          image_url: sql<string | null>`coalesce(
            nullif(${pages.hero_image_url}, ''),
            nullif(${pages.images}->>0, ''),
            (
              select nullif(s.content_json->>'image_url', '') from page_sections s
              where s.page_id = ${sql.raw('"pages"."id"')}
                and coalesce(s.content_json->>'image_url', '') <> ''
              order by s.sort_order asc, s.id asc
              limit 1
            ),
            (
              select nullif(s.content_json->'images'->>0, '') from page_sections s
              where s.page_id = ${sql.raw('"pages"."id"')}
                and coalesce(s.content_json->'images'->>0, '') <> ''
              order by s.sort_order asc, s.id asc
              limit 1
            )
          )`,
          images: pages.images,
        })
        .from(pages)
        .where(
          or(
            ilike(pages.title_en, searchTerm),
            ilike(pages.title_bn, searchTerm)
          )
        )
        .limit(PER_TABLE_LIMIT),

      db
        .select({
          id: campaigns.id,
          slug: campaigns.slug,
          title: isBn ? campaigns.name_bn : campaigns.name_en,
          description: isBn ? campaigns.description_bn : campaigns.description_en,
          // Campaigns carry no media of their own: use their banners, then the
          // collection their CTA points at (e.g. /en/collection/flash-summer-sale).
          image_url: sql<string | null>`coalesce(
            (
              select b.image_url from banners b
              where b.campaign_id = ${sql.raw('"campaigns"."id"')} and coalesce(b.image_url, '') <> ''
              order by b.sort_order asc, b.id asc
              limit 1
            ),
            (
              select b.images->>0 from banners b
              where b.campaign_id = ${sql.raw('"campaigns"."id"')} and coalesce(b.images->>0, '') <> ''
              order by b.sort_order asc, b.id asc
              limit 1
            ),
            (
              select coalesce(
                nullif(c.hero_image_url, ''),
                nullif(c.carousel_images->>0, ''),
                (
                  select p.image_url from products p
                  join collection_products cp on cp.product_id = p.id
                  where cp.collection_id = c.id and coalesce(p.image_url, '') <> ''
                  order by cp.sort_order asc, p.id asc
                  limit 1
                )
              )
              from collections c
              where c.slug = substring(${campaigns.cta_url} from '([^/?#]+)/?$')
              limit 1
            )
          )`,
        })
        .from(campaigns)
        .where(
          or(
            ilike(campaigns.name_en, searchTerm),
            ilike(campaigns.name_bn, searchTerm),
            ilike(campaigns.description_en, searchTerm),
            ilike(campaigns.description_bn, searchTerm)
          )
        )
        .limit(PER_TABLE_LIMIT),
    ]);

  const results: SearchResult[] = [];

  for (const p of productRows) {
    results.push({
      type: 'product',
      id: p.id,
      slug: p.slug,
      title: (p.title as string) || '',
      description: p.description ?? undefined,
      image_url: resolveImage(p.image_url),
      matchPercentage: bestScore(p.title as string, p.description, trimmed),
      url: `/${locale}/shop/${p.slug}`,
    });
  }
  for (const c of collectionRows) {
    results.push({
      type: 'collection',
      id: c.id,
      slug: c.slug,
      title: (c.title as string) || '',
      description: c.description ?? undefined,
      image_url: resolveImage(c.image_url, c.carousel_images?.[0]),
      matchPercentage: bestScore(c.title as string, c.description, trimmed),
      url: `/${locale}/collection/${c.slug}`,
    });
  }
  for (const c of categoryRows) {
    results.push({
      type: 'category',
      id: c.id,
      slug: c.slug,
      title: (c.title as string) || '',
      description: c.description ?? undefined,
      image_url: resolveImage(c.image_url, c.carousel_images?.[0]),
      matchPercentage: bestScore(c.title as string, c.description, trimmed),
      url: `/${locale}/category/${c.slug}`,
    });
  }
  for (const p of pageRows) {
    results.push({
      type: 'page',
      id: p.id,
      slug: p.slug,
      title: (p.title as string) || '',
      image_url: resolveImage(p.image_url, p.images?.[0]),
      matchPercentage: bestScore(p.title as string, undefined, trimmed),
      url: `/${locale}/pages/${p.slug}`,
    });
  }
  for (const c of campaignRows) {
    results.push({
      type: 'campaign',
      id: c.id,
      slug: c.slug,
      title: (c.title as string) || '',
      description: c.description ?? undefined,
      image_url: resolveImage(c.image_url),
      matchPercentage: bestScore(c.title as string, c.description, trimmed),
      url: `/${locale}/campaign/${c.slug}`,
    });
  }

  const seen = new Set<string>();
  return results
    .sort((a, b) => b.matchPercentage - a.matchPercentage)
    .filter((r) => {
      if (seen.has(r.url)) return false;
      seen.add(r.url);
      return true;
    })
    .slice(0, limit);
}

const _searchContent = unstable_cache(
  async (query: string, locale: string, limit: number) => {
    return searchContent({ query, locale, limit });
  },
  ['search-content'],
  { revalidate: 60 }
);

export async function getSearchResults(
  query: string,
  locale: string,
  limit?: number
): Promise<SearchResult[]> {
  return _searchContent(query, locale, limit ?? SEARCH_LIMIT);
}
