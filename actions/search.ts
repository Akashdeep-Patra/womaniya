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
import { ilike, or, sql, desc } from 'drizzle-orm';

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

export async function searchContent(opts: SearchOptions): Promise<SearchResult[]> {
  const { query, locale, limit = SEARCH_LIMIT } = opts;
  const trimmed = query.trim();
  if (!trimmed) return [];

  const searchTerm = `%${trimmed}%`;
  const results: SearchResult[] = [];

  // ── Products ──
  const productResults = await db
    .select({
      id: products.id,
      slug: products.slug,
      title:
        locale === 'bn' ? products.name_bn : products.name_en,
      description:
        locale === 'bn' ? products.description_bn : products.description_en,
      image_url: products.image_url,
      match: sql<number>`
        GREATEST(
          similarity(${locale === 'bn' ? products.name_bn : products.name_en}, ${trimmed}),
          similarity(${locale === 'bn' ? products.description_bn : products.description_en}, ${trimmed})
        )
      `,
    })
    .from(products)
    .where(
      or(
        ilike(products.name_en, searchTerm),
        ilike(products.name_bn, searchTerm),
        ilike(products.description_en, searchTerm),
        ilike(products.description_bn, searchTerm),
        sql`similarity(${locale === 'bn' ? products.name_bn : products.name_en}, ${trimmed}) > 0.2`,
        sql`similarity(${locale === 'bn' ? products.description_bn : products.description_en}, ${trimmed}) > 0.2`
      )
    )
    .orderBy(desc(sql`match`))
    .limit(limit);

  for (const p of productResults) {
    results.push({
      type: 'product',
      id: p.id,
      slug: p.slug,
      title: (p.title as string) || '',
      description: p.description ?? undefined,
      image_url: p.image_url,
      matchPercentage: Math.round((Number(p.match) ?? 0) * 100),
      url: `/${locale}/shop/${p.slug}`,
    });
  }

  // ── Collections ──
  const collectionResults = await db
    .select({
      id: collections.id,
      slug: collections.slug,
      title:
        locale === 'bn' ? collections.name_bn : collections.name_en,
      description:
        locale === 'bn' ? collections.description_bn : collections.description_en,
      image_url: collections.hero_image_url,
      match: sql<number>`
        GREATEST(
          similarity(${locale === 'bn' ? collections.name_bn : collections.name_en}, ${trimmed}),
          similarity(${locale === 'bn' ? collections.description_bn : collections.description_en}, ${trimmed})
        )
      `,
    })
    .from(collections)
    .where(
      or(
        ilike(collections.name_en, searchTerm),
        ilike(collections.name_bn, searchTerm),
        ilike(collections.description_en, searchTerm),
        ilike(collections.description_bn, searchTerm),
        sql`similarity(${locale === 'bn' ? collections.name_bn : collections.name_en}, ${trimmed}) > 0.2`,
        sql`similarity(${locale === 'bn' ? collections.description_bn : collections.description_en}, ${trimmed}) > 0.2`
      )
    )
    .orderBy(desc(sql`match`))
    .limit(limit);

  for (const c of collectionResults) {
    results.push({
      type: 'collection',
      id: c.id,
      slug: c.slug,
      title: (c.title as string) || '',
      description: c.description ?? undefined,
      image_url: c.image_url ?? undefined,
      matchPercentage: Math.round((Number(c.match) ?? 0) * 100),
      url: `/${locale}/collections/${c.slug}`,
    });
  }

  // ── Categories ──
  const categoryResults = await db
    .select({
      id: categories.id,
      slug: categories.slug,
      title:
        locale === 'bn' ? categories.name_bn : categories.name_en,
      description:
        locale === 'bn' ? categories.description_bn : categories.description_en,
      image_url: categories.hero_image_url,
      match: sql<number>`
        GREATEST(
          similarity(${locale === 'bn' ? categories.name_bn : categories.name_en}, ${trimmed}),
          similarity(${locale === 'bn' ? categories.description_bn : categories.description_en}, ${trimmed})
        )
      `,
    })
    .from(categories)
    .where(
      or(
        ilike(categories.name_en, searchTerm),
        ilike(categories.name_bn, searchTerm),
        ilike(categories.description_en, searchTerm),
        ilike(categories.description_bn, searchTerm),
        sql`similarity(${locale === 'bn' ? categories.name_bn : categories.name_en}, ${trimmed}) > 0.2`,
        sql`similarity(${locale === 'bn' ? categories.description_bn : categories.description_en}, ${trimmed}) > 0.2`
      )
    )
    .orderBy(desc(sql`match`))
    .limit(limit);

  for (const c of categoryResults) {
    results.push({
      type: 'category',
      id: c.id,
      slug: c.slug,
      title: (c.title as string) || '',
      description: c.description ?? undefined,
      image_url: c.image_url ?? undefined,
      matchPercentage: Math.round((Number(c.match) ?? 0) * 100),
      url: `/${locale}/categories/${c.slug}`,
    });
  }

  // ── Pages ──
  const pageResults = await db
    .select({
      id: pages.id,
      slug: pages.slug,
      title:
        locale === 'bn' ? pages.title_bn : pages.title_en,
      image_url: pages.hero_image_url,
      match: sql<number>`
        GREATEST(
          similarity(${locale === 'bn' ? pages.title_bn : pages.title_en}, ${trimmed})
        )
      `,
    })
    .from(pages)
    .where(
      or(
        ilike(pages.title_en, searchTerm),
        ilike(pages.title_bn, searchTerm),
        sql`similarity(${locale === 'bn' ? pages.title_bn : pages.title_en}, ${trimmed}) > 0.2`
      )
    )
    .orderBy(desc(sql`match`))
    .limit(limit);

  for (const p of pageResults) {
    results.push({
      type: 'page',
      id: p.id,
      slug: p.slug,
      title: (p.title as string) || '',
      image_url: p.image_url ?? undefined,
      matchPercentage: Math.round((Number(p.match) ?? 0) * 100),
      url: `/${locale}/pages/${p.slug}`,
    });
  }

  // ── Campaigns ──
  const campaignResults = await db
    .select({
      id: campaigns.id,
      slug: campaigns.slug,
      title:
        locale === 'bn' ? campaigns.name_bn : campaigns.name_en,
      description:
        locale === 'bn' ? campaigns.description_bn : campaigns.description_en,
      match: sql<number>`
        GREATEST(
          similarity(${locale === 'bn' ? campaigns.name_bn : campaigns.name_en}, ${trimmed}),
          similarity(${locale === 'bn' ? campaigns.description_bn : campaigns.description_en}, ${trimmed})
        )
      `,
    })
    .from(campaigns)
    .where(
      or(
        ilike(campaigns.name_en, searchTerm),
        ilike(campaigns.name_bn, searchTerm),
        ilike(campaigns.description_en, searchTerm),
        ilike(campaigns.description_bn, searchTerm),
        sql`similarity(${locale === 'bn' ? campaigns.name_bn : campaigns.name_en}, ${trimmed}) > 0.2`,
        sql`similarity(${locale === 'bn' ? campaigns.description_bn : campaigns.description_en}, ${trimmed}) > 0.2`
      )
    )
    .orderBy(desc(sql`match`))
    .limit(limit);

  for (const c of campaignResults) {
    results.push({
      type: 'campaign',
      id: c.id,
      slug: c.slug,
      title: (c.title as string) || '',
      description: c.description ?? undefined,
      matchPercentage: Math.round((Number(c.match) ?? 0) * 100),
      url: `/${locale}/campaigns/${c.slug}`,
    });
  }

  // Sort all results by match percentage descending, then deduplicate by URL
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

/**
 * Cached wrapper around searchContent (60s TTL).
 */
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
