'use client';

/**
 * Recent search helpers backed by localStorage.
 * Keeps the 10 most recent unique queries, most-recent-first.
 */

export const RECENT_SEARCHES_KEY = 'recent-searches';
const MAX_RECENT = 10;

export function loadRecentQueries(): string[] {
  try {
    const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    return Array.isArray(parsed) ? parsed.filter((q): q is string => typeof q === 'string') : [];
  } catch {
    return [];
  }
}

export function persistRecentQueries(queries: string[]): void {
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(queries.slice(0, MAX_RECENT)));
  } catch {
    // localStorage unavailable (private mode, quota, SSR)
  }
}

export function addRecentQuery(queries: string[], query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return queries;
  return [trimmed, ...queries.filter((q) => q !== trimmed)].slice(0, MAX_RECENT);
}

export function clearRecentQueries(): void {
  try {
    localStorage.removeItem(RECENT_SEARCHES_KEY);
  } catch {
    // ignore
  }
}
