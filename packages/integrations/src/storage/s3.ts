import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  NotFound,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { ObjectStorage } from '@pipeline/domain';

export type S3StorageConfig = {
  endpoint?: string; // R2: https://<account>.r2.cloudflarestorage.com · local RustFS: http://localhost:9000
  region: string; // R2 uses "auto"
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle?: boolean; // true for local S3 servers
  /** Upload allowlist, enforced before signing. */
  maxUploadBytes: number;
  allowedContentTypes: readonly string[];
};

export function createS3ObjectStorage(cfg: S3StorageConfig): ObjectStorage {
  const s3 = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    forcePathStyle: cfg.forcePathStyle,
    credentials: { accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey },
  });
  const Bucket = cfg.bucket;

  return {
    async presignUpload({ key, contentType, contentLength, expiresInSeconds = 300 }) {
      if (!cfg.allowedContentTypes.includes(contentType))
        throw new Error(`content type not allowed: ${contentType}`);
      if (!Number.isInteger(contentLength) || contentLength <= 0 || contentLength > cfg.maxUploadBytes)
        throw new Error(`content length out of range: ${contentLength}`);
      const cmd = new PutObjectCommand({
        Bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: contentLength,
      });
      // Signing these headers means the upload must match them exactly.
      const url = await getSignedUrl(s3, cmd, {
        expiresIn: expiresInSeconds,
        signableHeaders: new Set(['content-type', 'content-length']),
      });
      return {
        url,
        method: 'PUT',
        headers: { 'content-type': contentType, 'content-length': String(contentLength) },
        expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
      };
    },
    async put(key, body, contentType) {
      await s3.send(new PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType }));
    },
    presignDownload: (key, expiresInSeconds = 300) =>
      getSignedUrl(s3, new GetObjectCommand({ Bucket, Key: key }), { expiresIn: expiresInSeconds }),
    async head(key) {
      try {
        const r = await s3.send(new HeadObjectCommand({ Bucket, Key: key }));
        return { contentType: r.ContentType, contentLength: r.ContentLength };
      } catch (e) {
        if (e instanceof NotFound || (e as { name?: string }).name === 'NotFound') return null;
        throw e;
      }
    },
    async delete(key) {
      await s3.send(new DeleteObjectCommand({ Bucket, Key: key }));
    },
    // Virus scanning hook: uploads land in a quarantine prefix and are scanned before use (ClamAV option,
    // docs/operations/self-hosting.md). Wired when the first upload feature ships (P2.5).
  };
}
