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
          image_url: products.image_url,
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
            ${collections.hero_image_url},
            ${collections.carousel_images}->>0,
            (
              select p.image_url from products p
              join collection_products cp on cp.product_id = p.id
              where cp.collection_id = collections.id and p.image_url is not null
              order by cp.sort_order asc, p.id asc
              limit 1
            ),
            (
              select b.image_url from banners b
              where b.collection_id = collections.id and b.image_url is not null
              order by b.sort_order asc, b.id asc
              limit 1
            ),
            (
              select b.images->>0 from banners b
              where b.collection_id = collections.id and b.images is not null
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
            ${categories.hero_image_url},
            ${categories.carousel_images}->>0,
            (
              select p.image_url from products p
              where p.category_id = categories.id and p.image_url is not null
              order by p.id asc
              limit 1
            ),
            (
              select b.image_url from banners b
              where b.category_id = categories.id and b.image_url is not null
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
          image_url: sql<string | null>`coalesce(${pages.hero_image_url}, ${pages.images}->>0)`,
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
          image_url: sql<string | null>`coalesce(
            (
              select b.image_url from banners b
              where b.campaign_id = campaigns.id and b.image_url is not null
              order by b.sort_order asc, b.id asc
              limit 1
            ),
            (
              select b.images->>0 from banners b
              where b.campaign_id = campaigns.id and b.images is not null
              order by b.sort_order asc, b.id asc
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
      image_url: p.image_url,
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
      image_url: c.image_url ?? c.carousel_images?.[0] ?? FALLBACK_IMAGE,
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
      image_url: c.image_url ?? c.carousel_images?.[0] ?? FALLBACK_IMAGE,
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
      image_url: p.image_url ?? p.images?.[0] ?? FALLBACK_IMAGE,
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
      image_url: c.image_url ?? FALLBACK_IMAGE,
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
