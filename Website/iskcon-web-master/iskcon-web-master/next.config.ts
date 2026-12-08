import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

/**
 * MEDIA_URLS accepts comma-separated image base URLs. SUPABASE_PUBLIC_URL should be the
 * exact public bucket base, e.g. https://<project-ref>.supabase.co/storage/v1/object/public/product-image.
 */
const mediaUrls = [
  ...(process.env.MEDIA_URLS || process.env.API_URL || "").split(","),
  process.env.SUPABASE_PUBLIC_URL || "",
];

const mediaPatterns = mediaUrls
  .map((u) => u.trim())
  .filter(Boolean)
  .map((u) => {
    const url = new URL(u);
    return {
      protocol: url.protocol.replace(":", "") as "http" | "https",
      hostname: url.hostname,
      port: url.port,
      pathname: `${url.pathname.replace(/\/+$/, "")}/**`,
    };
  });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true,
  experimental: {
    // ~7 KB of CSS total: inlining removes the render-blocking request for first-time visitors.
    inlineCss: true,
  },
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [60, 70, 75],
    deviceSizes: [390, 640, 828, 1080, 1280, 1600, 1920, 2400],
    imageSizes: [64, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: mediaPatterns,
    // Local development serves media from localhost:4000; never allow private IPs in production (SSRF guard)
    dangerouslyAllowLocalIP: process.env.NODE_ENV !== "production",
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        source: "/images/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
