import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { env } from "../../config/env.js";
import type { StorageDriver } from "./index.js";
import { supabaseObjectUrl, supabasePublicBaseUrl } from "./supabase-url.js";

/**
 * Supabase Storage using its S3-compatible API.
 * Public access is controlled by the bucket's public setting.
 * Only the resulting URL is stored in the database.
 */
export function s3Storage(): StorageDriver {
  const bucket = env.S3_BUCKET!;
  const publicBaseUrl = supabasePublicBaseUrl(
    env.S3_ENDPOINT!,
    env.S3_PUBLIC_URL!,
    bucket,
  );
  const client = new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    forcePathStyle: true,
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID!, secretAccessKey: env.S3_SECRET_ACCESS_KEY! },
  });

  return {
    async put(key, body, contentType) {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          // Keys are content-unique, so files can be cached forever
          CacheControl: "public, max-age=31536000, immutable",
        }),
      );
      return { key, url: supabaseObjectUrl(publicBaseUrl, key) };
    },
    async remove(key) {
      await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
}
