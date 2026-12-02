import { type NextRequest } from 'next/server';
import { search, refreshSearchIndex, indexEntity, removeFromIndex } from '@/actions/search';
import { unstable_cache } from 'next/cache';

export const dynamic = 'force-dynamic';

// ─── GET /api/search?q=term ──────────────────────────────────────
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q') || '';
  const limit = searchParams.get('limit') ? Number(searchParams.get('limit')) : 20;

  const result = await search(query, limit);

  return new Response(JSON.stringify(result), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 's-maxage=60, stale-while-revalidate',
    },
  });
}

// ─── POST /api/search/refresh ────────────────────────────────────
// Admin-only: refresh the search index (clear + rebuild from DB)
export async function POST(request: NextRequest) {
  // Simple auth check - only root admin
  const authHeader = request.headers.get('authorization');
  if (!process.env.ADMIN_PASSWORD || authHeader !== `Bearer ${process.env.ADMIN_PASSWORD}`) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  await refreshSearchIndex();

  return new Response(JSON.stringify({ success: true, message: 'Search index refreshed' }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
