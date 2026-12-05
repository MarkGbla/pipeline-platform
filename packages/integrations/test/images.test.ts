import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { createSharpImageNormalizer } from '../src/images';

describe('sharp image normalizer', () => {
  const n = createSharpImageNormalizer();

  it('re-encodes to WebP, drops EXIF (GPS) and caps the long edge', async () => {
    const jpeg = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#bde25b' } })
      .jpeg()
      .withExif({ IFD0: { Artist: 'someone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '8/1 29/1 0/1' } })
      .toBuffer();
    expect((await sharp(jpeg).metadata()).exif).toBeDefined();
    const out = await n.normalize(new Uint8Array(jpeg));
    const meta = await sharp(out.bytes).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
    expect([out.width, out.height]).toEqual([2400, 1200]);
    const thumb = await n.normalize(out.bytes, { maxEdge: 640, quality: 72 });
    expect([thumb.width, thumb.height]).toEqual([640, 320]);
    expect(thumb.bytes.length).toBeLessThan(out.bytes.length);
  });

  it('rejects anything that is not a PNG, JPEG or WebP image', async () => {
    await expect(n.normalize(new TextEncoder().encode('<svg onload="x()"/>'))).rejects.toThrow();
    const gif = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#000' } })
      .gif()
      .toBuffer();
    await expect(n.normalize(new Uint8Array(gif))).rejects.toThrow(/unsupported/);
  });
});
