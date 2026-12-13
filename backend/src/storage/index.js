import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config/env.js';
import { DATA_DIR } from '../db/index.js';

/** Local disk storage (APP_MODE=local). Paths are confined to data/uploads. */
function createLocalStorage(baseDir = path.join(DATA_DIR, 'uploads')) {
  const resolveSafe = (key) => {
    const full = path.resolve(baseDir, key);
    if (!full.startsWith(path.resolve(baseDir) + path.sep)) throw new Error('Invalid storage key');
    return full;
  };
  const mem = new Map(); // used when persistence is disabled (tests)
  return {
    kind: 'local',
    async put(key, body) {
      if (!config.LOCAL_PERSIST) return void mem.set(key, Buffer.from(body));
      const full = resolveSafe(key);
      await fs.mkdir(path.dirname(full), { recursive: true });
      await fs.writeFile(full, body);
    },
    async get(key) {
      if (!config.LOCAL_PERSIST) return mem.get(key) || null;
      try {
        return await fs.readFile(resolveSafe(key));
      } catch {
        return null;
      }
    },
    async delete(key) {
      if (!config.LOCAL_PERSIST) return void mem.delete(key);
      await fs.rm(resolveSafe(key), { force: true });
    },
    async getDownloadUrl() {
      return null; // streamed through the authorized API route instead
    },
    async putKbMetadata() {},
    async deleteKbMetadata() {},
  };
}

/** S3 storage (APP_MODE=aws): SSE-KMS encryption, short-lived presigned downloads. */
function createS3Storage() {
  let clientP;
  const load = async () => {
    if (!clientP) {
      clientP = (async () => {
        const s3 = await import('@aws-sdk/client-s3');
        const { getSignedUrl } = await import('@aws-sdk/s3-request-presigner');
        return { s3, getSignedUrl, client: new s3.S3Client({ region: config.AWS_REGION }) };
      })();
    }
    return clientP;
  };
  const Bucket = config.DOCUMENTS_BUCKET;
  const sse = config.KMS_KEY_ID ? { ServerSideEncryption: 'aws:kms', SSEKMSKeyId: config.KMS_KEY_ID } : { ServerSideEncryption: 'aws:kms' };

  return {
    kind: 's3',
    async put(key, body, contentType) {
      const { s3, client } = await load();
      await client.send(new s3.PutObjectCommand({ Bucket, Key: key, Body: body, ContentType: contentType, ...sse }));
    },
    async get(key) {
      const { s3, client } = await load();
      const res = await client.send(new s3.GetObjectCommand({ Bucket, Key: key }));
      return Buffer.from(await res.Body.transformToByteArray());
    },
    async delete(key) {
      const { s3, client } = await load();
      await client.send(new s3.DeleteObjectCommand({ Bucket, Key: key }));
    },
    async getDownloadUrl(key, filename) {
      const { s3, client, getSignedUrl } = await load();
      const cmd = new s3.GetObjectCommand({
        Bucket,
        Key: key,
        ResponseContentDisposition: `attachment; filename="${filename.replace(/["\\]/g, '')}"`,
      });
      return getSignedUrl(client, cmd, { expiresIn: 300 });
    },
    /**
     * Bedrock Knowledge Base metadata sidecar. Retrieval filters on orgId + visibility,
     * so the KB can never return another tenant's chunks.
     */
    async putKbMetadata(key, attrs) {
      const { s3, client } = await load();
      await client.send(
        new s3.PutObjectCommand({
          Bucket,
          Key: `${key}.metadata.json`,
          Body: JSON.stringify({ metadataAttributes: attrs }),
          ContentType: 'application/json',
          ...sse,
        }),
      );
    },
    async deleteKbMetadata(key) {
      const { s3, client } = await load();
      await client.send(new s3.DeleteObjectCommand({ Bucket, Key: `${key}.metadata.json` }));
    },
  };
}

let storage;
export function getStorage() {
  if (!storage) storage = config.isAws ? createS3Storage() : createLocalStorage();
  return storage;
}
