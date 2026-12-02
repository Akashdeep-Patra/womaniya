'use server';

import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';
import { sql } from 'drizzle-orm';

export interface SearchResult {
  [key: string]: unknown;
  entity_type: string;
  entity_id: number;
  entity_name: string | null;
  content: string | null;
  rank: number;
  similarity: number;
}

export interface SearchResponse {
  query: string;
  results: SearchResult[];
  total: number;
  cached: boolean;
}

// ─── Cached search function ──────────────────────────────────────
// 60-second TTL to minimize DB queries. updateTag('search') in
// revalidateAll() invalidates instantly on any data change.
const _search = unstable_cache(
  async (query: string, limit: number = 20): Promise<SearchResult[]> => {
    if (!query || query.trim().length < 2) return [];

    const trimmed = query.trim();
    const tsQuery = trimmed
      .split(/\s+/)
      .filter(Boolean)
      .map((w) => `${w}:*`)
      .join(' & ');

    const results = await db.execute<SearchResult>(sql`
      SELECT
        si.entity_type,
        si.entity_id,
        si.entity_name,
        si.content,
        ts_rank(si.tsv, to_tsquery('english', ${tsQuery})) AS rank,
        similarity(si.entity_name, ${trimmed}) AS similarity
      FROM search_index si
      WHERE
        si.tsv @@ to_tsquery('english', ${tsQuery})
        OR similarity(si.entity_name, ${trimmed}) > 0.3
      ORDER BY rank DESC, similarity DESC
      LIMIT ${limit}
    `);

    return results.rows as SearchResult[];
  },
  ['global-search'],
  { revalidate: 60, tags: ['search'] },
);

export async function search(query: string, limit: number = 20): Promise<SearchResponse> {
  const trimmed = query.trim();
  if (!trimmed || trimmed.length < 2) {
    return { query: trimmed, results: [], total: 0, cached: false };
  }

  const results = await _search(trimmed, limit);

  return {
    query: trimmed,
    results,
    total: results.length,
    cached: false,
  };
}

// ─── Refresh search index ─────────────────────────────────────────
// Call this after creating/updating/deleting entities to keep the
// search index in sync. Invalidates the search cache.
export async function refreshSearchIndex() {
  await db.execute(sql`REFRESH MATERIALIZED VIEW CONCURRENTLY IF EXISTS search_index`);
}

// ─── Add a single entity to the search index ──────────────────────
export async function indexEntity(
  entityType: string,
  entityId: number,
  entityName: string,
  content: string,
  lang: string = 'english',
) {
  await db.execute(sql`
    INSERT INTO search_index (entity_type, entity_id, entity_name, content, tsv, lang)
    VALUES (
      ${entityType},
      ${entityId},
      ${entityName},
      ${content},
      to_tsvector(${lang}::regconfig, ${content}),
      ${lang}
    )
    ON CONFLICT DO NOTHING
  `);
}

// ─── Remove an entity from the search index ───────────────────────
export async function removeFromIndex(entityType: string, entityId: number) {
  await db.execute(sql`
    DELETE FROM search_index
    WHERE entity_type = ${entityType} AND entity_id = ${entityId}
  `);
}
