const MAX_BYTES = 4 * 1024 * 1024;
const MAX_EDGE = 2400;

/** Keeps uploads under the server limit: large or oversized images are redrawn as WebP in the browser first. */
export async function prepareImage(file: File, maxEdge = MAX_EDGE): Promise<Blob> {
  if (file.size <= MAX_BYTES && ['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, fail) =>
    canvas.toBlob((b) => (b ? ok(b) : fail(new Error('encode'))), 'image/webp', 0.85),
  );
}
