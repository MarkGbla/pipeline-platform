import { CreateBucketCommand, HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { loadIntegrationsConfig } from '../src/config';

/** Creates the S3 bucket if it doesn't exist (local RustFS or a fresh self-hosted server). Safe to re-run. */
const { storage: s } = loadIntegrationsConfig(process.env);
const s3 = new S3Client({
  // A custom endpoint (RustFS, MinIO) rejects the location constraint the SDK adds for non-default regions.
  region: s.endpoint ? 'us-east-1' : s.region,
  endpoint: s.endpoint,
  forcePathStyle: s.forcePathStyle,
  credentials: { accessKeyId: s.accessKeyId, secretAccessKey: s.secretAccessKey },
});
try {
  await s3.send(new HeadBucketCommand({ Bucket: s.bucket }));
  console.log(`bucket "${s.bucket}" already exists`);
} catch {
  await s3.send(new CreateBucketCommand({ Bucket: s.bucket }));
  console.log(`created bucket "${s.bucket}"`);
}
