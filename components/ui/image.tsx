'use client';

import NextImage from 'next/image';
import type { ImageProps } from 'next/image';
import { useEffect, useRef, useState } from 'react';

/**
 * Wrapper around next/image with a direct-source fallback.
 *
 * Next.js tries the built-in optimizer first. If that request fails (for
 * example, the Vercel Hobby image quota returns 402), the image reloads
 * straight from its source URL (Blob storage). Each page load tries the
 * optimizer again, so images go back to optimized delivery when the quota
 * resets.
 */
export function Image({ src, unoptimized, onError, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  // A new source should try the optimizer again.
  useEffect(() => {
    setFailed(false);
  }, [src]);

  // An eager/priority image can fail before React hydrates and attaches
  // onError (the 402 arrives with the first HTML). Check the DOM once after
  // mount so an already-failed image still falls back.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) {
      setFailed(true);
    }
  }, [src, failed]);

  return (
    <NextImage
      ref={imgRef}
      {...props}
      src={src}
      unoptimized={unoptimized || failed}
      onError={(event) => {
        if (!failed) setFailed(true);
        onError?.(event);
      }}
    />
  );
}

export default Image;
