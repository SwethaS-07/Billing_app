import type { Metadata, Viewport } from "next";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { JsonLd } from "@/components/seo/JsonLd";
import { getCollections } from "@/lib/catalog";
import { getSettings } from "@/lib/cms";
import { organizationJsonLd } from "@/lib/seo";
import { siteConfig } from "@/lib/site";
import { iskconFont } from "./fonts";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await getSettings();
  const share = site.defaultShareImage;
  return {
    metadataBase: new URL(siteConfig.url),
    title: { default: `${site.legalName} — ${site.tagline}`, template: `%s | ${site.legalName}` },
    description: site.description,
    applicationName: site.legalName,
    keywords: site.keywords,
    authors: [{ name: site.legalName }],
    creator: site.legalName,
    publisher: site.legalName,
    category: "shopping",
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      siteName: site.legalName,
      locale: siteConfig.locale,
      url: "/",
      images: share ? [{ url: share.src, width: share.width, height: share.height, alt: share.alt }] : undefined,
    },
    twitter: { card: "summary_large_image" },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    },
    formatDetection: { telephone: false, email: false, address: false },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [all, settings] = await Promise.all([getCollections(), getSettings()]);
  const collections = all.map(({ slug, name, tagline }) => ({ slug, name, tagline }));

  return (
    <html lang="en" className={iskconFont.variable}>
      {/* Extensions (ColorZilla, Grammarly, etc.) inject attributes on <body> before hydration. */}
      <body suppressHydrationWarning>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <Header collections={collections} siteName={settings.site.name} navigation={settings.navigation} />
        <main id="main">{children}</main>
        <Footer site={settings.site} footer={settings.footer} />
        <JsonLd data={organizationJsonLd(settings.site)} />
      </body>
    </html>
  );
}
