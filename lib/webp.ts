import sharp from 'sharp';
import {
  MAX_IMAGE_UPLOAD_BYTES,
  OPTIMIZED_MAX_BYTES,
  WEBP_MAX_DIMENSION,
  WEBP_QUALITY,
} from './image-constants';

export { MAX_IMAGE_UPLOAD_BYTES, OPTIMIZED_MAX_BYTES, WEBP_MAX_DIMENSION, WEBP_QUALITY };

export type ImageKind = 'png' | 'jpeg' | 'webp' | 'gif' | 'avif' | 'heic' | 'svg' | 'unknown';

/** Detect the real image format from its bytes, never from its file name. */
export function detectImageKind(input: Buffer): ImageKind {
  if (input.length >= 8 && input.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  if (input.length >= 3 && input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff) return 'jpeg';
  if (
    input.length >= 12 &&
    input.subarray(0, 4).toString('ascii') === 'RIFF' &&
    input.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'webp';
  }
  if (input.length >= 6) {
    const gif = input.subarray(0, 6).toString('ascii');
    if (gif === 'GIF87a' || gif === 'GIF89a') return 'gif';
  }
  if (input.length >= 12 && input.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = input.subarray(8, 12).toString('ascii');
    if (brand.startsWith('avif') || brand.startsWith('avis')) return 'avif';
    if (['heic', 'heix', 'hevc', 'hevx', 'mif1', 'msf1'].some((b) => brand.startsWith(b))) return 'heic';
  }
  const head = input
    .subarray(0, 512)
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trimStart()
    .toLowerCase();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'svg';
  return 'unknown';
}

/** Returns true when the bytes start with the WebP (RIFF....WEBP) signature. */
export function isWebpBytes(input: Buffer): boolean {
  return detectImageKind(input) === 'webp';
}

/** True only for https URLs on the Vercel Blob public host. */
export function isAllowedBlobUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('.public.blob.vercel-storage.com');
  } catch {
    return false;
  }
}

/** Convert any raster image (PNG, JPEG, HEIC, AVIF, WebP) to WebP. */
export async function toWebp(input: Buffer): Promise<Buffer> {
  return sharp(input, { failOn: 'none', limitInputPixels: 100_000_000 })
    .rotate()
    .resize({
      width: WEBP_MAX_DIMENSION,
      height: WEBP_MAX_DIMENSION,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: WEBP_QUALITY, effort: 4, smartSubsample: true })
    .toBuffer();
}

/** True when the bytes are real WebP, small enough and within the size cap. */
export async function isOptimizedImage(input: Buffer): Promise<boolean> {
  if (!isWebpBytes(input) || input.length > OPTIMIZED_MAX_BYTES) return false;
  try {
    const meta = await sharp(input, { failOn: 'none' }).metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    return width > 0 && height > 0 && width <= WEBP_MAX_DIMENSION && height <= WEBP_MAX_DIMENSION;
  } catch {
    return false;
  }
}

export type PreparedImage = {
  buffer: Buffer;
  contentType: string;
  extension: string;
  converted: boolean;
};

/**
 * Prepare an uploaded image for storage:
 * - SVG and GIF pass through unchanged (GIF may be animated).
 * - A WebP that is already small and right-sized passes through unchanged.
 * - Everything else is converted to real WebP on the server.
 */
export async function prepareUploadImage(input: Buffer): Promise<PreparedImage> {
  if (input.length === 0) throw new Error('Empty file');

  const kind = detectImageKind(input);
  if (kind === 'svg') {
    return { buffer: input, contentType: 'image/svg+xml', extension: 'svg', converted: false };
  }
  if (kind === 'gif') {
    return { buffer: input, contentType: 'image/gif', extension: 'gif', converted: false };
  }
  if (kind === 'unknown') {
    throw new Error('Invalid or unsupported image file.');
  }
  if (kind === 'webp' && (await isOptimizedImage(input))) {
    return { buffer: input, contentType: 'image/webp', extension: 'webp', converted: false };
  }

  let buffer: Buffer;
  try {
    buffer = await toWebp(input);
  } catch {
    throw new Error('Invalid or unsupported image file.');
  }
  return { buffer, contentType: 'image/webp', extension: 'webp', converted: true };
}
