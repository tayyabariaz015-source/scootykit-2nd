import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Public bucket: only own or licensed photos. Anyone with the URL can open these files. */
export const BUCKET = "product-images";
/** Private bucket for assets whose rights are not confirmed (AI renders, supplier photos). Admins only, signed URLs. */
export const REVIEW_BUCKET = "review-images";
export type StorageBucket = typeof BUCKET | typeof REVIEW_BUCKET;

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Longest edge after optimisation; product photos are shown at most ~1200px wide. */
const MAX_EDGE = 2000;

const TYPES: Record<string, { ext: string; check: (b: Uint8Array) => boolean }> = {
  "image/jpeg": { ext: "jpg", check: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", check: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  "image/webp": {
    ext: "webp",
    check: (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP",
  },
  "image/avif": { ext: "avif", check: (b) => String.fromCharCode(...b.slice(4, 12)).startsWith("ftypavi") },
};

/** Marker stored in product_images.url for files in the private bucket (they have no public URL). */
export const reviewMarker = (path: string) => `${REVIEW_BUCKET}:${path}`;

/**
 * JPG/PNG/WebP become WebP (quality 85, longest edge ≤ 2000px, transparency kept). AVIF and anything
 * sharp can't read are stored as uploaded. Never makes a file bigger than the original WebP.
 */
async function optimise(bytes: Uint8Array, type: string): Promise<{ bytes: Uint8Array; type: string; ext: string }> {
  const original = { bytes, type, ext: TYPES[type].ext };
  if (type === "image/avif") return original;
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(bytes, { failOn: "error" })
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 85, effort: 4 })
      .toBuffer();
    if (type === "image/webp" && out.length >= bytes.length) return original;
    return { bytes: new Uint8Array(out), type: "image/webp", ext: "webp" };
  } catch (e) {
    console.warn("[storage:optimise] stored the original file", e instanceof Error ? e.message : e);
    return original;
  }
}

/**
 * Validates (declared type, size AND magic bytes), optimises, then uploads an image.
 * Storage RLS additionally requires is_admin() for both buckets.
 */
export async function uploadImageFile(
  supabase: SupabaseClient,
  file: File,
  folder: string,
  bucket: StorageBucket = BUCKET,
): Promise<{ url: string; path: string; bucket: StorageBucket } | { error: string }> {
  const type = TYPES[file.type];
  if (!type) return { error: "Only JPG, PNG, WebP or AVIF images are allowed" };
  if (file.size > MAX_IMAGE_BYTES) return { error: "Image must be 5 MB or smaller" };
  const raw = new Uint8Array(await file.arrayBuffer());
  if (raw.length < 12 || !type.check(raw)) return { error: "File content doesn't match its image type" };

  const img = await optimise(raw, file.type);
  const path = `${folder}/${crypto.randomUUID()}.${img.ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, img.bytes, {
    contentType: img.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    console.error("[storage:upload]", error);
    return { error: "Upload failed" };
  }
  if (bucket === REVIEW_BUCKET) return { url: reviewMarker(path), path, bucket };
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { url: data.publicUrl, path, bucket };
}

export async function removeStorageObjects(supabase: SupabaseClient, paths: string[], bucket: StorageBucket = BUCKET) {
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(bucket).remove(paths);
  if (error) console.error("[storage:remove]", error);
}

/** Short-lived links so admins can preview files in the private bucket. */
export async function signedUrls(supabase: SupabaseClient, paths: string[], expiresIn = 3600): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (paths.length === 0) return out;
  const { data, error } = await supabase.storage.from(REVIEW_BUCKET).createSignedUrls(paths, expiresIn);
  if (error) console.error("[storage:sign]", error);
  for (const d of data ?? []) if (d.path && d.signedUrl) out.set(d.path, d.signedUrl);
  return out;
}

/** Copies a reviewed file into the public bucket and returns its public URL. The caller removes the private copy. */
export async function copyToPublic(supabase: SupabaseClient, path: string): Promise<{ url: string } | { error: string }> {
  const { error } = await supabase.storage.from(REVIEW_BUCKET).copy(path, path, { destinationBucket: BUCKET });
  if (error) {
    console.error("[storage:copy]", error);
    return { error: "Couldn't copy the file to public storage" };
  }
  return { url: supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
}
