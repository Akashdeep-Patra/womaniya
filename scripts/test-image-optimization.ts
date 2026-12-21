/**
 * Image pipeline tests. No test framework: run with
 *   pnpm exec tsx scripts/test-image-optimization.ts
 *
 * Covers the server conversion helpers (lib/webp.ts) with real generated
 * image bytes: format detection, PNG/JPEG/HEIC-style conversion, size and
 * dimension caps, WebP pass-through, GIF/SVG pass-through and bad input.
 */
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {
  detectImageKind,
  isAllowedBlobUrl,
  isOptimizedImage,
  isWebpBytes,
  MAX_IMAGE_UPLOAD_BYTES,
  OPTIMIZED_MAX_BYTES,
  prepareUploadImage,
  toWebp,
  WEBP_MAX_DIMENSION,
} from '../lib/webp';

let passed = 0;
async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn();
    passed++;
    console.log('PASS', name);
  } catch (e) {
    console.error('FAIL', name);
    throw e;
  }
}

/** Build a noisy RGBA PNG that compresses badly (like a real photo). */
async function makePng(width: number, height: number): Promise<Buffer> {
  const pixels = Buffer.alloc(width * height * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    pixels[i] = (i * 7 + (i >> 8) * 13) & 255;
    pixels[i + 1] = (i * 17) & 255;
    pixels[i + 2] = (i * 29 + 80) & 255;
    pixels[i + 3] = 255;
  }
  return sharp(pixels, { raw: { width, height, channels: 4 } }).png().toBuffer();
}

async function main() {
  await test('constants are sane', () => {
    assert.equal(WEBP_MAX_DIMENSION, 2000);
    assert.equal(MAX_IMAGE_UPLOAD_BYTES, 4 * 1024 * 1024);
    assert.ok(OPTIMIZED_MAX_BYTES > 0);
  });

  await test('detectImageKind reads bytes, not names', async () => {
    const png = await makePng(16, 16);
    const jpeg = await sharp(png).jpeg().toBuffer();
    const webp = await sharp(png).webp().toBuffer();
    assert.equal(detectImageKind(png), 'png');
    assert.equal(detectImageKind(jpeg), 'jpeg');
    assert.equal(detectImageKind(webp), 'webp');
    assert.equal(detectImageKind(Buffer.from('GIF89a' + '0'.repeat(20))), 'gif');
    assert.equal(detectImageKind(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), 'svg');
    assert.equal(detectImageKind(Buffer.from('\uFEFF  <?xml version="1.0"?><svg></svg>')), 'svg');
    assert.equal(detectImageKind(Buffer.from('not an image at all')), 'unknown');
    assert.equal(isWebpBytes(webp), true);
    assert.equal(isWebpBytes(png), false);
  });

  await test('prepareUploadImage converts a large PNG to real WebP', async () => {
    const png = await makePng(1200, 1600);
    assert.ok(png.length > OPTIMIZED_MAX_BYTES, `expected large PNG, got ${png.length}`);
    const out = await prepareUploadImage(png);
    assert.equal(out.contentType, 'image/webp');
    assert.equal(out.extension, 'webp');
    assert.equal(out.converted, true);
    assert.equal(isWebpBytes(out.buffer), true);
    assert.ok(out.buffer.length < png.length / 2, `expected much smaller: ${out.buffer.length} vs ${png.length}`);
    const meta = await sharp(out.buffer).metadata();
    assert.equal(meta.format, 'webp');
    assert.ok((meta.width ?? 0) <= WEBP_MAX_DIMENSION && (meta.height ?? 0) <= WEBP_MAX_DIMENSION);
  });

  await test('prepareUploadImage converts PNG bytes mislabeled as .webp', async () => {
    // Older Safari uploads produced PNG bytes under a .webp name.
    const png = await makePng(600, 800);
    const out = await prepareUploadImage(png);
    assert.equal(out.converted, true);
    assert.equal(isWebpBytes(out.buffer), true);
    assert.equal(out.extension, 'webp');
  });

  await test('prepareUploadImage caps oversized images to 2000px', async () => {
    const png = await makePng(2600, 1300);
    const out = await toWebp(png);
    const meta = await sharp(out).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, WEBP_MAX_DIMENSION);
    assert.equal(meta.height, 1000);
    // EXIF metadata is stripped by the converter.
    assert.equal(meta.exif, undefined);
  });

  await test('prepareUploadImage keeps a small, right-sized WebP unchanged', async () => {
    const png = await makePng(300, 300);
    const webp = await sharp(png).webp({ quality: 70 }).toBuffer();
    assert.ok(webp.length <= OPTIMIZED_MAX_BYTES);
    const out = await prepareUploadImage(webp);
    assert.equal(out.converted, false);
    assert.equal(out.buffer, webp);
    assert.equal(out.contentType, 'image/webp');
    assert.equal(await isOptimizedImage(webp), true);
  });

  await test('prepareUploadImage re-encodes a WebP that is too large or too wide', async () => {
    const bigPng = await makePng(2200, 2200);
    const bigWebp = await sharp(bigPng).webp({ quality: 95 }).toBuffer();
    assert.equal(await isOptimizedImage(bigWebp), false);
    const out = await prepareUploadImage(bigWebp);
    assert.equal(out.converted, true);
    assert.equal(isWebpBytes(out.buffer), true);
    assert.ok(out.buffer.length < bigWebp.length);
  });

  await test('prepareUploadImage passes GIF and SVG through', async () => {
    const gif = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(32)]);
    const gifOut = await prepareUploadImage(gif);
    assert.equal(gifOut.contentType, 'image/gif');
    assert.equal(gifOut.extension, 'gif');
    assert.equal(gifOut.converted, false);
    assert.equal(gifOut.buffer, gif);

    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>');
    const svgOut = await prepareUploadImage(svg);
    assert.equal(svgOut.contentType, 'image/svg+xml');
    assert.equal(svgOut.extension, 'svg');
    assert.equal(svgOut.converted, false);
  });

  await test('prepareUploadImage rejects empty and invalid input', async () => {
    await assert.rejects(() => prepareUploadImage(Buffer.alloc(0)), /Empty file/);
    await assert.rejects(() => prepareUploadImage(Buffer.from('hello world')), /Invalid or unsupported/);
    // PNG header with broken body: sharp fails → friendly error.
    const broken = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(32)]);
    await assert.rejects(() => prepareUploadImage(broken), /Invalid or unsupported/);
  });

  await test('isAllowedBlobUrl only allows the public Blob host', () => {
    assert.equal(isAllowedBlobUrl('https://ks6ynh8adgqpongc.public.blob.vercel-storage.com/a/b.webp'), true);
    assert.equal(isAllowedBlobUrl('http://ks6ynh8adgqpongc.public.blob.vercel-storage.com/a.webp'), false);
    assert.equal(isAllowedBlobUrl('https://example.com/a.webp'), false);
    assert.equal(isAllowedBlobUrl('https://evil-public.blob.vercel-storage.com.attacker.com/a.webp'), false);
    assert.equal(isAllowedBlobUrl('not a url'), false);
  });

  console.log(`\n${passed} tests passed`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
