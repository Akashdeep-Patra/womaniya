'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { XIcon, SearchIcon, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useMediaQuery } from '@/lib/use-media-query';
import { cn } from '@/lib/utils';
import {
  Sheet,
  SheetContent,
  SheetClose,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Dialog as DialogPrimitive } from 'radix-ui';

function debounce<Args extends unknown[]>(
  func: (...args: Args) => void,
  wait: number
) {
  let timeout: NodeJS.Timeout | null = null;
  return (...args: Args) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}

interface SearchResult {
  type: 'product' | 'collection' | 'category' | 'page' | 'campaign';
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

export function SearchPalette({
  isOpen,
  onOpenChange,
  locale,
}: SearchPaletteProps) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const isMobile = useMediaQuery('(max-width: 639px)');

  const debouncedSearch = useMemo(
    () =>
      debounce(async (q: string) => {
        if (!q.trim()) {
          setResults([]);
          setIsLoading(false);
          return;
        }
        setIsLoading(true);
        try {
          const res = await fetch(
            `/api/search?q=${encodeURIComponent(q)}&locale=${locale}`
          );
          const data = await res.json();
          setResults(data.results || []);
          setHighlightedIndex(0);
        } catch (err) {
          console.error('Search error:', err);
          setResults([]);
        } finally {
          setIsLoading(false);
        }
      }, 300),
    [locale]
  );

  // Reset highlight when query changes
  useEffect(() => {
    setHighlightedIndex(-1);
  }, [query]);

  // Handle search input change
  const handleQueryChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value;
      setQuery(val);
      debouncedSearch(val);
    },
    [debouncedSearch]
  );

  // Navigate to selected result
  const navigateTo = useCallback(
    (url: string) => {
      onOpenChange(false);
      setQuery('');
      setResults([]);
      router.push(url);
    },
    [router, onOpenChange]
  );

  // Highlight navigation with arrow keys
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        setQuery('');
        setResults([]);
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < results.length) {
          navigateTo(results[highlightedIndex].url);
        } else if (results.length > 0) {
          navigateTo(results[0].url);
        }
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev >= results.length - 1 ? 0 : prev + 1
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex((prev) =>
          prev <= 0 ? results.length - 1 : prev - 1
        );
        return;
      }
    },
    [results, highlightedIndex, navigateTo, onOpenChange]
  );

  // Auto-focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Close on Escape globally
  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
      }
    };
    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onOpenChange]);

  // Cmd+K / Ctrl+K global shortcut
  useEffect(() => {
    const handleShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        onOpenChange(!isOpen);
      }
    };
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, [isOpen, onOpenChange]);

  const TYPE_LABELS: Record<SearchResult['type'], string> = {
    product: 'Product',
    collection: 'Collection',
    category: 'Category',
    page: 'Page',
    campaign: 'Campaign',
  };

  const renderResults = () => {
    if (results.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-12 text-center">
          {query.trim() ? (
            <>
              <p className="text-muted-foreground text-sm">No results found</p>
              <p className="text-xs text-muted-foreground/50 mt-1">
                Try searching for "saree", "jamdani", or "silk"
              </p>
            </>
          ) : (
            <>
              <p className="text-muted-foreground text-sm">
                Start typing to search
              </p>
              <p className="text-xs text-muted-foreground/50 mt-1">
                Products, collections, categories, pages &amp; campaigns
              </p>
            </>
          )}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-1">
        {results.map((item, idx) => (
          <button
            key={`${item.type}-${item.id}`}
            onClick={() => navigateTo(item.url)}
            className={cn(
              'group flex items-center gap-3 px-3 py-2.5 rounded-xl border border-transparent transition-all duration-200',
              highlightedIndex === idx
                ? 'bg-primary/10 border-primary/20 text-primary'
                : 'hover:bg-accent/50 hover:border-accent/20'
            )}
          >
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] font-semibold text-muted-foreground/50 uppercase tracking-wider">
                {TYPE_LABELS[item.type]}
              </span>
              <span className="text-xs font-mono text-primary font-semibold">
                {item.matchPercentage}%
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {item.title}
              </p>
              {item.description && (
                <p className="text-xs text-muted-foreground truncate">
                  {item.description}
                </p>
              )}
            </div>
            <div className="shrink-0 text-xs text-muted-foreground/40">
              <ArrowRight className="h-3 w-3 opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </button>
        ))}
      </div>
    );
  };

  const mobileTrigger = (
    <SheetTrigger>
      <button
        aria-label="Search"
        className="flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 backdrop-blur-md px-2.5 py-1.5 text-foreground/80 hover:bg-background hover:border-primary transition-colors"
      >
        <SearchIcon className="h-4 w-4 shrink-0" />
        <span className="font-sans-en text-[10px] tracking-[0.18em] font-medium uppercase">
          Search
        </span>
      </button>
    </SheetTrigger>
  );

  const desktopTrigger = (
    <DialogPrimitive.Trigger asChild>
      <button
        aria-label="Search"
        className="flex items-center gap-1.5 rounded-full border border-border/60 bg-background/80 backdrop-blur-md px-2.5 py-1.5 text-foreground/80 hover:bg-background hover:border-primary transition-colors"
      >
        <SearchIcon className="h-4 w-4 shrink-0" />
        <span className="font-sans-en text-[10px] tracking-[0.18em] font-medium uppercase">
          Search
        </span>
      </button>
    </DialogPrimitive.Trigger>
  );

  if (isMobile) {
    // Mobile: bottom sheet
    return (
      <Sheet open={isOpen} onOpenChange={onOpenChange}>
        {mobileTrigger}
        <SheetContent
          side="bottom"
          className="z-60 max-h-[85vh] border-t rounded-t-2xl p-4 sm:p-6"
          showCloseButton={false}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
              <input
                ref={inputRef}
                autoFocus
                type="text"
                value={query}
                onChange={handleQueryChange}
                onKeyDown={handleKeyDown}
                placeholder="Search products, collections, pages…"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-background border border-border/60 text-sm focus:outline-none focus:border-primary transition-colors"
              />
              {query.trim() && (
                <button
                  onClick={() => {
                    setQuery('');
                    setResults([]);
                    setHighlightedIndex(-1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Clear search"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              )}
            </div>
            <SheetClose className="ring-offset-background focus:ring-ring data-[state=open]:bg-secondary absolute top-3 right-3 rounded-xs opacity-70 cursor-pointer transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none">
              <XIcon className="size-4" />
              <span className="sr-only">Close</span>
            </SheetClose>
          </div>

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-8 text-muted-foreground/50 text-sm animate-pulse">
              Searching…
            </div>
          ) : (
            renderResults()
          )}
        </SheetContent>
      </Sheet>
    );
  }

  // Desktop: centered modal dialog
  return (
    <DialogPrimitive.Root open={isOpen} onOpenChange={onOpenChange}>
      {desktopTrigger}
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-60 bg-black/40 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className="z-60 fixed top-[min(20vh,140px)] left-1/2 -translate-x-1/2 max-w-[560px] rounded-2xl border border-border bg-background p-0 shadow-2xl outline-none"
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-border/50">
            <div className="relative flex-1">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground/50" />
              <input
                ref={inputRef}
                autoFocus
                type="text"
                value={query}
                onChange={handleQueryChange}
                onKeyDown={handleKeyDown}
                placeholder="Search products, collections, pages…"
                className="w-full pl-10 pr-10 py-2 rounded-xl bg-transparent text-sm focus:outline-none"
              />
              {query.trim() && (
                <button
                  onClick={() => {
                    setQuery('');
                    setResults([]);
                    setHighlightedIndex(-1);
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label="Clear search"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              )}
            </div>
            <button
              onClick={() => onOpenChange(false)}
              className="text-muted-foreground hover:text-foreground transition-colors"
              aria-label="Close"
            >
              <XIcon className="h-5 w-5" />
            </button>
          </div>

          <div className="overflow-y-auto max-h-[60vh] px-5 pb-5">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-8 text-muted-foreground/50 text-sm animate-pulse">
                Searching…
              </div>
            ) : (
              renderResults()
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

