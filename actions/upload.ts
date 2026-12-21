'use server';
import { auth } from '@/auth';

import { put } from '@vercel/blob';
import { recordMediaAsset } from '@/actions/media';
import { logger } from '@/lib/logger';
import { getBlobToken } from '@/lib/blob-token';
import { toWebp } from '@/lib/webp';

export async function uploadImageToBlob(formData: FormData, pathPrefix = 'products'): Promise<string> {
  const session = await auth();
  if (!session) throw new Error('Unauthorized');
  const file = formData.get('file') as File;

  if (!file || file.size === 0) {
    throw new Error('No file provided');
  }

  const MAX_SIZE = 4 * 1024 * 1024; // 4 MB
  if (file.size > MAX_SIZE) {
    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    throw new Error(`File too large (${sizeMB} MB). Maximum is 4 MB. Please compress or resize the image first.`);
  }

  // Always store real WebP, regardless of what the browser sent.
  let webp: Buffer;
  try {
    webp = await toWebp(Buffer.from(await file.arrayBuffer()));
  } catch (e) {
    logger.warn('Image conversion failed', { error: e });
    throw new Error('Invalid or unsupported image file.');
  }

  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/\s+/g, '-').replace(/[^a-zA-Z0-9.-]/g, '_');
  const filename = `${pathPrefix}/${Date.now()}-${baseName || 'image'}.webp`;
  const { url } = await put(filename, webp, {
    access: 'public',
    contentType: 'image/webp',
    token: getBlobToken(),
    addRandomSuffix: false,
  });

  try {
    await recordMediaAsset({
      url,
      filename,
      mime_type: 'image/webp',
      size_bytes: webp.length,
    });
  } catch (e) {
    logger.warn('Failed to record media asset after upload', { url, error: e });
  }

  return url;
}
