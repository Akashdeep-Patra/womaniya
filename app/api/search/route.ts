import { NextResponse } from 'next/server';
import { getSearchResults } from '@/actions/search';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get('q') ?? '';
  const locale = searchParams.get('locale') ?? 'en';
  const limit = searchParams.get('limit')
    ? parseInt(searchParams.get('limit')!, 10)
    : undefined;

  try {
    const results = await getSearchResults(q, locale, limit);
    return NextResponse.json({ results, query: q, count: results.length });
  } catch (error) {
    console.error('Search API error:', error);
    return NextResponse.json(
      { error: 'Search failed', results: [], query: q },
      { status: 500 }
    );
  }
}
