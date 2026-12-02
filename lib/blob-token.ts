// Vercel Blob token resolution.
// The blob store uses the WOMANIYA_ prefix, so the read-write token
// is stored as WOMANIYA_READ_WRITE_TOKEN. Fall back to the default
// BLOB_READ_WRITE_TOKEN for local dev / old stores.
export function getBlobToken(): string | undefined {
  return process.env.WOMANIYA_READ_WRITE_TOKEN || process.env.BLOB_READ_WRITE_TOKEN;
}
