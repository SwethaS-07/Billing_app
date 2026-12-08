function isLocalHostname(hostname: string) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "::1" ||
    host.startsWith("127.")
  );
}

export function supabasePublicBaseUrl(
  endpointValue: string,
  publicUrlValue: string,
  bucket: string,
) {
  const endpoint = new URL(endpointValue);
  const publicUrl = new URL(publicUrlValue);
  const endpointPath = endpoint.pathname.replace(/\/+$/, "");
  const publicPath = publicUrl.pathname.replace(/\/+$/, "");
  const expectedPublicPath = `/storage/v1/object/public/${bucket}`;
  const isSupabaseHost = endpoint.hostname.toLowerCase().endsWith(".supabase.co");

  if (
    endpoint.protocol !== "https:" ||
    publicUrl.protocol !== "https:" ||
    !isSupabaseHost ||
    endpoint.hostname.toLowerCase() !== publicUrl.hostname.toLowerCase() ||
    endpoint.port !== publicUrl.port ||
    isLocalHostname(endpoint.hostname) ||
    endpointPath !== "/storage/v1/s3" ||
    publicPath !== expectedPublicPath ||
    endpoint.username ||
    endpoint.password ||
    endpoint.search ||
    endpoint.hash ||
    publicUrl.username ||
    publicUrl.password ||
    publicUrl.search ||
    publicUrl.hash
  ) {
    throw new Error(
      `S3_ENDPOINT and S3_PUBLIC_URL must identify the same HTTPS Supabase project and the ${bucket} public bucket`,
    );
  }

  return publicUrl.toString().replace(/\/+$/, "");
}

export function supabaseObjectUrl(publicBaseUrl: string, key: string) {
  const segments = key.split("/");
  if (!key || segments.some((segment) => !segment || segment === "." || segment === "..")) {
    throw new Error("Invalid Supabase storage key");
  }

  return `${publicBaseUrl}/${segments.map(encodeURIComponent).join("/")}`;
}

export function assertProductionMediaUrl(urlValue: string, publicBaseValue: string) {
  const url = new URL(urlValue);
  const publicBase = new URL(publicBaseValue);
  const basePath = publicBase.pathname.replace(/\/+$/, "");

  if (
    url.protocol !== "https:" ||
    isLocalHostname(url.hostname) ||
    url.origin !== publicBase.origin ||
    !url.pathname.startsWith(`${basePath}/`) ||
    url.search ||
    url.hash ||
    url.username ||
    url.password
  ) {
    throw new Error("Storage returned a non-public URL for a production image upload");
  }
}
