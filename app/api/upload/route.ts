import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { head } from '@vercel/blob';
import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { recordMediaAsset } from '@/actions/media';
import { ratelimit } from '@/lib/ratelimit';
import { logger } from '@/lib/logger';
import { getBlobToken } from '@/lib/blob-token';

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as HandleUploadBody;

  try {
    if (ratelimit) {
      const ip = request.headers.get('x-forwarded-for') ?? '127.0.0.1';
      const { success } = await ratelimit.limit(`upload_token_${ip}`);
      if (!success) {
        return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
      }
    }

    const jsonResponse = await handleUpload({
      body,
      request,
      token: getBlobToken(),
      onBeforeGenerateToken: async (
        pathname: string,
        /* clientPayload */
      ) => {
        // Authenticate the user before generating the token
        const session = await auth();
        if (!session) {
          throw new Error('Unauthorized');
        }

        logger.info('Upload token generated', { pathname, user: session.user?.email || 'admin' });

        return {
          allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/heic', 'image/heif'],
          maximumSizeInBytes: 25 * 1024 * 1024, // 25MB
          // Uploads are unique, immutable files: cache them in browsers for a year
          // instead of the one-month default.
          cacheControlMaxAge: 31536000,
          tokenPayload: JSON.stringify({
            userId: session.user?.id || 'admin',
          }),
        };
      },
      onUploadCompleted: async ({ blob }) => {
        logger.info('Upload completed', { url: blob.url });
        try {
          let sizeBytes = 0;
          try {
            const blobInfo = await head(blob.url);
            sizeBytes = blobInfo.size;
          } catch {
            logger.warn('Could not fetch blob size', { url: blob.url });
          }
          await recordMediaAsset({
            url: blob.url,
            filename: blob.pathname,
            mime_type: blob.contentType,
            size_bytes: sizeBytes,
          });
        } catch (e) {
          logger.warn('Failed to record media asset', { url: blob.url, error: e });
        }
      },
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    logger.error('Upload handler error', { error });
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }, // The webhook will retry 5 times waiting for a 200
    );
  }
}
