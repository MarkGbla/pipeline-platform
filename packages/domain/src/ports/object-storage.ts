export type PresignedUpload = {
  url: string;
  method: 'PUT';
  headers: Record<string, string>;
  expiresAt: Date;
};

/** S3 API (Cloudflare R2 hosted, any S3-compatible server locally). Buckets are private; access is only via short-lived URLs. */
export interface ObjectStorage {
  /** Signs exact Content-Type and Content-Length, so the client cannot upload another type or size. */
  presignUpload(input: {
    key: string;
    contentType: string;
    contentLength: number;
    expiresInSeconds?: number;
  }): Promise<PresignedUpload>;
  /** Server-side write, for content the server produced itself (e.g. re-encoded images). */
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  presignDownload(key: string, expiresInSeconds?: number): Promise<string>;
  head(key: string): Promise<{ contentType?: string; contentLength?: number } | null>;
  delete(key: string): Promise<void>;
}
