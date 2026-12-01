import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { CMS_TAG } from "@/lib/api";

const secret = process.env.REVALIDATE_SECRET ?? "";

const valid = (given: string | null) => {
  if (!secret || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
};

/**
 * Called by the backend after every admin save. Expiring the "cms" tag immediately (expire: 0)
 * means the very next page view rebuilds with the new content instead of serving the old copy once.
 */
export async function POST(req: NextRequest) {
  if (!valid(req.headers.get("x-revalidate-secret"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  revalidateTag(CMS_TAG, { expire: 0 });
  return NextResponse.json({ revalidated: true, at: Date.now() });
}
