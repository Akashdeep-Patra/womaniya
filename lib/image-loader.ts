type LoaderArgs = { src: string; width: number; quality?: number };

/**
 * Local media lives in `public/` and is served with immutable cache headers
 * (see the media rule in next.config.ts). Routing it through `/_next/image`
 * makes the platform answer with `Cache-Control: public, max-age=0,
 * must-revalidate`, so browsers re-download it on every navigation. Serve those
 * files directly and keep the optimizer for remote (Vercel Blob) media.
 */
export default function imageLoader({ src, width, quality }: LoaderArgs): string {
  if (src.startsWith('/') || src.startsWith('data:') || src.startsWith('blob:')) {
    return src;
  }

  const params = new URLSearchParams({ url: src, w: String(width) });
  if (quality) params.set('q', String(quality));
  return `/_next/image?${params.toString()}`;
}
