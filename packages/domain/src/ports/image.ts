/** Decodes an uploaded image and re-encodes it as WebP: strips metadata (EXIF, GPS) and anything that isn't pixels. */
export interface ImageNormalizer {
  /** Throws if the input isn't a decodable PNG, JPEG or WebP image. */
  normalize(
    input: Uint8Array,
    opts?: { maxEdge?: number; quality?: number },
  ): Promise<{ bytes: Uint8Array; width: number; height: number }>;
}
