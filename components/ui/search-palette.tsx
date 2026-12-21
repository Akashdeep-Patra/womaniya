'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from '@/components/ui/image';
import { motion } from 'framer-motion';
import {
  XIcon,
  SearchIcon,
  ArrowRight,
  Clock as ClockIcon,
  Sparkles as SparklesIcon,
  Package as PackageIcon,
  Folder as FolderIcon,
  Tag as TagIcon,
  FileText as FileTextIcon,
  Megaphone as MegaphoneIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { cn } from '@/lib/utils';
import { Dialog as DialogPrimitive } from 'radix-ui';
import {
  addRecentQuery,
  clearRecentQueries,
  loadRecentQueries,
  persistRecentQueries,
} from '@/lib/use-recent-search';

/* ────────────────────────────────────────────────────────────────
   Trigger (owned by the palette, placed by the header)
──────────────────────────────────────────────────────────────── */
export function SearchTrigger({
  onClick,
  className,
}: {
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Search"
      className={cn(
        'flex items-center justify-center rounded-full border border-border/60 bg-background/80 backdrop-blur-md text-foreground/80 hover:bg-background hover:border-primary transition-colors',
        'size-8 md:size-auto md:gap-1.5 md:px-2.5 md:py-1.5',
        className
      )}
    >
      <SearchIcon className="h-4 w-4 shrink-0" />
      <span className="hidden md:inline font-sans-en text-[10px] tracking-[0.18em] font-medium uppercase">
        Search
      </span>
    </button>
  );
}

/* ────────────────────────────────────────────────────────────────
   Types & constants
──────────────────────────────────────────────────────────────── */
type ResultType = 'product' | 'collection' | 'category' | 'page' | 'campaign';

interface SearchResult {
  type: ResultType;
  id: number;
  slug: string;
  title: string;
  description?: string;
  image_url?: string;
  matchPercentage: number;
  url: string;
}

interface SearchPaletteProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  locale: string;
}

const GROUP_ORDER: ResultType[] = ['product', 'collection', 'category', 'page', 'campaign'];

const GROUP_LABELS: Record<ResultType, string> = {
  product: 'Products',
  collection: 'Collections',
  category: 'Categories',
  page: 'Pages',
  campaign: 'Campaigns',
};

const TYPE_LABELS: Record<ResultType, string> = {
  product: 'Product',
  collection: 'Collection',
  category: 'Category',
  page: 'Page',
  campaign: 'Campaign',
};

const TYPE_ICONS: Record<ResultType, typeof PackageIcon> = {
  product: PackageIcon,
  collection: FolderIcon,
  category: TagIcon,
  page: FileTextIcon,
  campaign: MegaphoneIcon,
};

const POPULAR_QUERIES = ['Jamdani', 'Ajrakh', 'Kurta', 'Dress', 'Top', 'Collection'];

const MIN_QUERY_LENGTH = 3;

function debounce<Args extends unknown[]>(func: (...args: Args) => void, wait: number) {
  let timeout: NodeJS.Timeout | null = null;
  return (...args: Args) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

/* ────────────────────────────────────────────────────────────────
   Result row
──────────────────────────────────────────────────────────────── */
function ResultRow({
  item,
  index,
  active,
  onSelect,
  onHover,
}: {
  item: SearchResult;
  index: number;
  active: boolean;
  onSelect: () => void;
  onHover: () => void;
}) {
  const FallbackIcon = TYPE_ICONS[item.type];
  const [imageFailed, setImageFailed] = useState(false);

  return (
    <motion.button
      id={`search-result-${index}`}
      type="button"
      onClick={onSelect}
      onMouseEnter={onHover}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.16, delay: Math.min(index, 6) * 0.015 }}
      className={cn(
        'group flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition-colors',
        active
          ? 'border-primary/30 bg-primary/10'
          : 'border-transparent hover:border-accent/30 hover:bg-accent/50'
      )}
    >
      <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border/40 bg-muted">
        {item.image_url && !imageFailed ? (
          <Image
            src={item.image_url}
            alt=""
            fill
            sizes="44px"
            loading="eager"
            className="object-cover"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-muted-foreground/50">
            <FallbackIcon className="h-4 w-4" />
          </span>
        )}
      </span>

      <span className="min-w-0 flex-1">
        <span className="mb-0.5 flex items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">
            {TYPE_LABELS[item.type]}
          </span>
          <span className="font-mono text-[11px] font-semibold text-primary/90">
            {item.matchPercentage}%
          </span>
        </span>
        <span className="block truncate text-sm font-medium text-foreground">{item.title}</span>
        {item.description && (
          <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
        )}
      </span>

      <ArrowRight
        className={cn(
          'h-3.5 w-3.5 shrink-0 text-muted-foreground/50 transition-opacity',
          active ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        )}
      />
    </motion.button>
  );
}

/* ────────────────────────────────────────────────────────────────
   Chip
──────────────────────────────────────────────────────────────── */
function Chip({
  label,
  icon,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-full border border-border/60 bg-background/60 px-3 py-1.5 text-xs text-foreground/80 transition-colors hover:border-primary/40 hover:bg-primary/5 hover:text-foreground"
    >
      {icon}
      {label}
    </button>
  );
}

/* ────────────────────────────────────────────────────────────────
   Palette
──────────────────────────────────────────────────────────────── */
export function SearchPalette({ isOpen, onOpenChange, locale }: SearchPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [recentQueries, setRecentQueries] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  /* ── sections in visual order ─────────────────────────────── */
  const sections = useMemo(
    () =>
      GROUP_ORDER.map((type) => ({
        type,
        label: GROUP_LABELS[type],
        items: results.filter((r) => r.type === type),
      })).filter((s) => s.items.length > 0),
    [results]
  );

  // Flat order must match the visual order so arrow keys follow the screen
  const flatResults = useMemo(() => sections.flatMap((s) => s.items), [sections]);

  /* ── searching ────────────────────────────────────────────── */
  const runSearch = useCallback(
    async (value: string) => {
      const trimmed = value.trim();

      abortRef.current?.abort();

      if (trimmed.length < MIN_QUERY_LENGTH) {
        setResults([]);
        setIsLoading(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setIsLoading(true);

      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmed)}&locale=${locale}`,
          { signal: controller.signal }
        );
        const data = await res.json();
        setResults(data.results || []);
        setHighlightedIndex(0);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          console.error('Search error:', err);
        }
        setResults([]);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    },
    [locale]
  );

  const debouncedSearch = useMemo(() => debounce(runSearch, 250), [runSearch]);

  useEffect(() => () => abortRef.current?.abort(), []);

  /* ── recents ──────────────────────────────────────────────── */
  useEffect(() => {
    if (isOpen) {
      setRecentQueries(loadRecentQueries());
      // focus after the dialog paints
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [isOpen]);

  const rememberQuery = useCallback((value: string) => {
    if (!value.trim()) return;
    setRecentQueries((prev) => {
      const next = addRecentQuery(prev, value);
      persistRecentQueries(next);
      return next;
    });
  }, []);

  const handleClearRecent = useCallback(() => {
    clearRecentQueries();
    setRecentQueries([]);
  }, []);

  /* ── navigation ───────────────────────────────────────────── */
  const navigateTo = useCallback(
    (url: string) => {
      rememberQuery(query);
      onOpenChange(false);
      setQuery('');
      setResults([]);
      setHighlightedIndex(-1);
      router.push(url);
    },
    [router, onOpenChange, rememberQuery, query]
  );

  const applyQuery = useCallback(
    (value: string) => {
      setQuery(value);
      setResults([]);
      setHighlightedIndex(-1);
      runSearch(value);
      inputRef.current?.focus();
    },
    [runSearch]
  );

  const handleQueryChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value;
      setQuery(value);
      setHighlightedIndex(-1);
      debouncedSearch(value);
    },
    [debouncedSearch]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (flatResults.length === 0) return;
        const target = flatResults[Math.max(highlightedIndex, 0)];
        if (target) navigateTo(target.url);
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          flatResults.length === 0 ? -1 : prev >= flatResults.length - 1 ? 0 : prev + 1
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          flatResults.length === 0 ? -1 : prev <= 0 ? flatResults.length - 1 : prev - 1
        );
      }
    },
    [flatResults, highlightedIndex, navigateTo, onOpenChange]
  );

  const handleInputKeyDown = handleKeyDown;

  /* ── keyboard: scroll active row into view ────────────────── */
  useEffect(() => {
    if (highlightedIndex < 0) return;
    document
      .getElementById(`search-result-${highlightedIndex}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIndex]);

  /* ── global shortcuts ─────────────────────────────────────── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        onOpenChange(!isOpen);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onOpenChange]);

  /* ── rendering helpers ────────────────────────────────────── */
  const trimmedQuery = query.trim();

  const clearButton = query.length > 0 ? (
    <button
      type="button"
      onClick={() => {
        setQuery('');
        setResults([]);
        setHighlightedIndex(-1);
        inputRef.current?.focus();
      }}
      className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label="Clear search"
    >
      <XIcon className="h-3.5 w-3.5" />
    </button>
  ) : null;

  const loadingRows = (
    <div className="flex flex-col gap-2 px-1 py-2" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex animate-pulse items-center gap-3 rounded-xl p-2">
          <div className="h-11 w-11 shrink-0 rounded-lg bg-muted/60" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className={cn('h-2 rounded bg-muted/60', i === 1 ? 'w-1/3' : 'w-1/2')} />
            <div className={cn('h-2 rounded bg-muted/40', i === 1 ? 'w-2/3' : 'w-3/4')} />
          </div>
        </div>
      ))}
    </div>
  );

  const renderIdleState = () => (
    <div className="flex flex-col gap-5 px-1 py-3">
      {recentQueries.length > 0 && (
        <section>
          <div className="mb-2 flex items-center justify-between px-1">
            <h3 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/60">
              Recent searches
            </h3>
            <button
              type="button"
              onClick={handleClearRecent}
              className="text-[11px] text-muted-foreground/60 transition-colors hover:text-foreground"
            >
              Clear
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {recentQueries.map((q) => (
              <Chip
                key={q}
                label={q}
                icon={<ClockIcon className="h-3.5 w-3.5 text-muted-foreground/60" />}
                onClick={() => applyQuery(q)}
              />
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/60">
          Popular right now
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_QUERIES.map((q) => (
            <Chip
              key={q}
              label={q}
              icon={<SparklesIcon className="h-3.5 w-3.5 text-primary/70" />}
              onClick={() => applyQuery(q)}
            />
          ))}
        </div>
      </section>

      <p className="px-1 text-[11px] text-muted-foreground/50">
        Search across products, collections, categories, pages and campaigns.
      </p>
    </div>
  );

  const renderEmptyState = () => (
    <div className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <div className="flex size-11 items-center justify-center rounded-full bg-muted/60">
        <SearchIcon className="h-5 w-5 text-muted-foreground/60" />
      </div>
      {trimmedQuery.length > 0 && trimmedQuery.length < MIN_QUERY_LENGTH ? (
        <p className="text-sm text-muted-foreground">
          Keep typing — at least {MIN_QUERY_LENGTH} characters
        </p>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">No results for “{trimmedQuery}”</p>
          <p className="text-xs text-muted-foreground/60">Try one of these instead</p>
          <div className="flex flex-wrap justify-center gap-1.5">
            {POPULAR_QUERIES.slice(0, 4).map((q) => (
              <Chip
                key={q}
                label={q}
                icon={<SparklesIcon className="h-3.5 w-3.5 text-primary/70" />}
                onClick={() => applyQuery(q)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );

  const renderResults = () => {
    if (isLoading) return loadingRows;
    if (results.length === 0) {
      return trimmedQuery.length === 0 ? renderIdleState() : renderEmptyState();
    }

    let flatIndex = 0;
    return (
      <div className="flex flex-col gap-1">
        {sections.map((section) => (
          <section key={section.type} className="pt-1 first:pt-0">
            <h3 className="flex items-baseline justify-between px-2.5 pb-1 pt-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/60">
              <span>{section.label}</span>
              <span className="font-mono text-[10px] text-muted-foreground/40">
                {section.items.length}
              </span>
            </h3>
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const index = flatIndex++;
                return (
                  <ResultRow
                    key={`${item.type}-${item.id}`}
                    item={item}
                    index={index}
                    active={highlightedIndex === index}
                    onSelect={() => navigateTo(item.url)}
                    onHover={() => setHighlightedIndex(index)}
                  />
                );
              })}
            </div>
          </section>
        ))}
      </div>
    );
  };

  /* ── dialog ───────────────────────────────────────────────── */
  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-black/40 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className={cn(
            'z-60 fixed flex flex-col overflow-hidden border border-border bg-background shadow-2xl outline-none',
            // Desktop / tablet: centered command palette
            'sm:left-1/2 sm:top-[min(20vh,140px)] sm:w-[92vw] sm:max-w-[600px] sm:-translate-x-1/2 sm:rounded-2xl',
            // Mobile: bottom sheet
            'max-sm:inset-x-0 max-sm:bottom-0 max-sm:max-h-[85vh] max-sm:rounded-t-2xl max-sm:pb-[env(safe-area-inset-bottom)]'
          )}
        >
          {/* Accessible dialog title (Radix DialogContent requires DialogTitle) */}
          <DialogPrimitive.Title className="sr-only">
            Search Womaniya
          </DialogPrimitive.Title>

          {/* Drag handle (mobile only) */}
          <div className="flex shrink-0 justify-center pt-2.5 pb-1 sm:hidden">
            <div className="h-1 w-10 rounded-full bg-border" />
          </div>

          {/* Header */}
          <div className="flex shrink-0 items-center gap-2 border-border/50 px-4 pb-3 pt-1 sm:gap-3 sm:border-b sm:px-5 sm:py-4">
            <div className="relative min-w-0 flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
              <input
                ref={inputRef}
                autoFocus
                type="text"
                value={query}
                onChange={handleQueryChange}
                onKeyDown={handleInputKeyDown}
                placeholder="Search products, collections, pages…"
                className="w-full rounded-xl border border-border/60 bg-background py-2.5 pl-9 pr-9 text-sm transition-colors focus:border-primary focus:outline-none sm:border-transparent sm:bg-transparent sm:py-1.5"
              />
              {clearButton}
            </div>
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              aria-label="Close"
              className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border/60 bg-background text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:size-8 sm:border-transparent sm:bg-transparent"
            >
              <XIcon className="h-4 w-4" />
            </button>
          </div>

          {/* Status line */}
          <div className="flex shrink-0 items-center justify-between px-4 pt-2 text-[11px] text-muted-foreground/60 sm:px-5">
            <span>
              {isLoading
                ? 'Searching…'
                : results.length > 0
                  ? `${results.length} result${results.length === 1 ? '' : 's'}`
                  : trimmedQuery.length >= MIN_QUERY_LENGTH
                    ? 'No matches'
                    : 'Search Womaniya'}
            </span>
            <span className="hidden font-mono text-[10px] uppercase tracking-widest sm:inline">
              esc
            </span>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 pt-1 sm:px-3">
            {renderResults()}
          </div>

          {/* Footer hints (desktop) */}
          <div className="hidden shrink-0 items-center justify-end gap-4 border-t border-border/50 px-5 py-2 text-[10px] uppercase tracking-widest text-muted-foreground/60 sm:flex">
            <span>↑↓ navigate</span>
            <span>↵ open</span>
            <span>esc close</span>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
