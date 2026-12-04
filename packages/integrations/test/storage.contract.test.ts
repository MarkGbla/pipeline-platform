import { CreateBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createS3ObjectStorage, type S3StorageConfig } from '../src/storage/s3';

let minio: StartedTestContainer;
let cfg: S3StorageConfig;
beforeAll(async () => {
  minio = await new GenericContainer('minio/minio:latest')
    .withCommand(['server', '/data'])
    .withEnvironment({ MINIO_ROOT_USER: 'minio', MINIO_ROOT_PASSWORD: 'minio-secret' })
    .withExposedPorts(9000)
    .withWaitStrategy(Wait.forHttp('/minio/health/ready', 9000))
    .start();
  cfg = {
    endpoint: `http://${minio.getHost()}:${minio.getMappedPort(9000)}`,
    region: 'us-east-1',
    bucket: 'pipeline-test',
    accessKeyId: 'minio',
    secretAccessKey: 'minio-secret',
    forcePathStyle: true,
    maxUploadBytes: 1024,
    allowedContentTypes: ['text/plain'],
  };
  const s3 = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint,
    forcePathStyle: true,
    credentials: { accessKeyId: 'minio', secretAccessKey: 'minio-secret' },
  });
  await s3.send(new CreateBucketCommand({ Bucket: cfg.bucket }));
}, 120_000);
afterAll(() => minio?.stop());

describe('ObjectStorage contract: s3 (MinIO)', () => {
  it('uploads through a presigned URL, then heads, downloads and deletes', async () => {
    const storage = createS3ObjectStorage(cfg);
    const body = 'evidence file';
    const up = await storage.presignUpload({
      key: 'uploads/a.txt',
      contentType: 'text/plain',
      contentLength: body.length,
    });
    expect((await fetch(up.url, { method: up.method, headers: up.headers, body })).status).toBe(200);
    expect(await storage.head('uploads/a.txt')).toEqual({
      contentType: 'text/plain',
      contentLength: body.length,
    });
    expect(await (await fetch(await storage.presignDownload('uploads/a.txt'))).text()).toBe(body);
    await storage.delete('uploads/a.txt');
    expect(await storage.head('uploads/a.txt')).toBeNull();
  });

  it('rejects a content type or size outside the allowlist before signing', async () => {
    const storage = createS3ObjectStorage(cfg);
    await expect(
      storage.presignUpload({ key: 'k', contentType: 'application/x-msdownload', contentLength: 10 }),
    ).rejects.toThrow(/content type/);
    await expect(
      storage.presignUpload({ key: 'k', contentType: 'text/plain', contentLength: 4096 }),
    ).rejects.toThrow(/length/);
  });

  it('refuses an upload whose content type differs from the signed one', async () => {
    const storage = createS3ObjectStorage(cfg);
    const up = await storage.presignUpload({
      key: 'uploads/b.txt',
      contentType: 'text/plain',
      contentLength: 5,
    });
    const res = await fetch(up.url, {
      method: 'PUT',
      headers: { ...up.headers, 'content-type': 'text/html' },
      body: 'hello',
    });
    expect(res.status).toBe(403);
  });
});
