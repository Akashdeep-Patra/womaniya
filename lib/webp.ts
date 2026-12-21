import sharp from 'sharp';

/** Longest side kept when converting an image to WebP. */
export const WEBP_MAX_DIMENSION = 2000;
/** WebP encoder quality. */
export const WEBP_QUALITY = 80;
/** Files at or below this size are treated as already optimized. */
export const OPTIMIZED_MAX_BYTES = 500 * 1024;

/** Returns true when the bytes start with the WebP (RIFF....WEBP) signature. */
export function isWebpBytes(input: Buffer): boolean {
  return (
    input.length >= 12 &&
    input.subarray(0, 4).toString('ascii') === 'RIFF' &&
    input.subarray(8, 12).toString('ascii') === 'WEBP'
  );
}

/**
 * Convert any raster image (PNG, JPEG, HEIC, AVIF, WebP, ...) to WebP.
 * Rotates by EXIF first, keeps the original size up to WEBP_MAX_DIMENSION.
 */
export async function toWebp(input: Buffer): Promise<Buffer> {
  return sharp(input, { failOn: 'none' })
    .rotate()
    .resize({
      width: WEBP_MAX_DIMENSION,
      height: WEBP_MAX_DIMENSION,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .webp({ quality: WEBP_QUALITY })
    .toBuffer();
}
