// Client-safe image rules. Shared by the server converter (lib/webp.ts) and
// the admin Media Library UI.

/** Longest side kept when converting an image to WebP. */
export const WEBP_MAX_DIMENSION = 2000;
/** WebP encoder quality. */
export const WEBP_QUALITY = 80;
/** Files at or below this size are treated as already optimized. */
export const OPTIMIZED_MAX_BYTES = 500 * 1024;
/** Largest original file the upload endpoints accept. */
export const MAX_IMAGE_UPLOAD_BYTES = 4 * 1024 * 1024;
