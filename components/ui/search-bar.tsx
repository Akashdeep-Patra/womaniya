'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { cn } from '@/lib/utils';

export interface SearchBarProps {
  placeholder?: string;
  initialQuery?: string;
  onSearch?: (query: string) => void;
  compact?: boolean;
}

export function SearchBar({
  placeholder = 'Search products, categories, collections...',
  initialQuery = '',
  onSearch,
  compact = false,
}: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Array<{
    entity_type: string;
    entity_id: number;
    entity_name: string | null;
    rank?: number;
    similarity?: number;
  }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimeout = useRef<NodeJS.Timeout | null>(null);

  const performSearch = useCallback(async (q: string) => {
    if (!q || q.trim().length < 2) {
      setResults([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { search } = await import('@/actions/search');
      const result = await search(q);
      setResults(result.results);
    } catch (e: any) {
      setError(e.message || 'Search failed');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);

    if (debounceTimeout.current) {
      clearTimeout(debounceTimeout.current);
    }

    debounceTimeout.current = setTimeout(() => {
      performSearch(value);
    }, 300);
  }, [performSearch]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' && query.trim().length >= 2) {
        e.preventDefault();
        if (results.length > 0 && onSearch) {
          onSearch(`${results[0].entity_type}:${results[0].entity_id}`);
        }
      }
    },
    [query, results, onSearch],
  );

  useEffect(() => {
    return () => {
      if (debounceTimeout.current) clearTimeout(debounceTimeout.current);
    };
  }, []);

  return (
    <div className="relative w-full max-w-md">
      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={loading}
        className={cn(
          'w-full rounded-lg border border-border bg-background px-3 py-2 pl-10 pr-4 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors',
          compact && 'text-xs py-1.5 px-2',
          loading && 'pointer-events-none cursor-not-allowed opacity-50'
        )}
        aria-label={placeholder}
        aria-live="polite"
        aria-busy={loading}
      />
      {loading && (
        <div className="absolute right-2 top-1/2 -translate-y-1/2 align-middle animate-spin size-3.5 opacity-70">
          <svg viewBox="0 0 24 24" className="size-inherit">
            <circle
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth={4}
              fill="none"
            />
            <path
              d="M5 12.55a11 11 0 014.544 1.113s-.937 2.949-1.438 4.363c-.5.655-1.048 1.268-1.627 1.825L5 31.95a1 1 0 01-2 0z"
            />
          </svg>
        </div>
      )}
      {results.length > 0 && !loading && (
        <div
          className={cn(
            'absolute right-0 w-64 mt-2 origin-top bg-background rounded-lg border border-border shadow-lg z-50 min-w-[160px] max-w-md',
            compact && 'mt-1'
          )}
        >
          {results.map((result, i) => (
            <div
              key={i}
              className={cn(
                'px-3 py-2 cursor-pointer select-none hover:bg-primary/5 transition-colors first:rounded-t-lg last:rounded-b-lg',
                compact && 'px-2 py-1 text-xs'
              )}
              onClick={() => {
                if (onSearch) {
                  onSearch(`${result.entity_type}:${result.entity_id}`);
                }
                if (result.entity_type === 'product') {
                  window.location.href = `/${result.entity_type}/${result.entity_id}`;
                }
              }}
            >
              <div className="font-medium truncate line-clamp-1">
                {result.entity_name || 'Unnamed'}
              </div>
              {result.similarity !== undefined && (
                <div className="text-xs text-primary/60 line-clamp-1">
                  Match: {Math.round(result.similarity * 100)}%
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {error && (
        <div
          className="absolute right-0 mt-2 w-max max-w-xs text-xs text-red-600 bg-red-100 rounded px-2 py-1"
        >
          {error}
        </div>
      )}
    </div>
  );
}
