import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "../../config/env.js";
import type { StorageDriver } from "./index.js";

/**
 * E2E Networks Object Storage (EOS) speaks the S3 API.
 * Path-style addressing is required by EOS; objects are public-read so the website/CDN can serve them.
 * Only the resulting URL is stored in the database.
 */
export function s3Storage(): StorageDriver {
  const client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true,
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID!, secretAccessKey: env.S3_SECRET_ACCESS_KEY! },
  });
  const bucket = env.S3_BUCKET!;
  const publicBase = env.S3_PUBLIC_URL!.replace(/\/$/, "");

  return {
    async put(key, body, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          ACL: "public-read",
          // Keys are content-unique, so files can be cached forever
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
      return { key, url: `${publicBase}/${key}` };
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}
