import type { ImageNormalizer } from '@pipeline/domain';
import sharp from 'sharp';

const MAX_EDGE = 2400;
const MAX_PIXELS = 40_000_000; // refuses decompression bombs before decoding

/** Re-encodes to WebP: rotates by EXIF, then drops all metadata (EXIF, GPS, ICC beyond sRGB) and resizes large images. */
export function createSharpImageNormalizer(): ImageNormalizer {
  return {
    async normalize(input, opts = {}) {
      const img = sharp(input, { limitInputPixels: MAX_PIXELS, failOn: 'error' });
      const { format } = await img.metadata();
      if (format !== 'png' && format !== 'jpeg' && format !== 'webp')
        throw new Error(`unsupported format: ${format}`);
      const { data, info } = await img
        .rotate()
        .resize({
          width: opts.maxEdge ?? MAX_EDGE,
          height: opts.maxEdge ?? MAX_EDGE,
          fit: 'inside',
          withoutEnlargement: true,
        })
        .webp({ quality: opts.quality ?? 82 })
        .toBuffer({ resolveWithObject: true });
      return { bytes: new Uint8Array(data), width: info.width, height: info.height };
    },
  };
}
