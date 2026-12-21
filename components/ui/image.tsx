'use client';

import NextImage from 'next/image';
import type { ImageProps } from 'next/image';
import { useEffect, useState } from 'react';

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

  // A new source should try the optimizer again.
  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <NextImage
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
