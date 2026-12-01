/**
 * Content managed in the admin portal and served by the backend (`/api/v1/public/*`).
 * Every text, image, link and ordering the storefront shows outside the product catalog lives here.
 */
import type { ImageAsset } from "@/lib/types";

export type Link = { label: string; href: string };

export type SiteSettings = {
  site: {
    name: string;
    legalName: string;
    tagline: string;
    description: string;
    /** <title> of the home page */
    homeTitle: string;
    keywords: string[];
    email: string;
    phone: string;
    hours: string;
    address: { streetAddress: string; addressLocality: string; addressRegion: string; postalCode: string; addressCountry: string };
    social: { name: string; href: string }[];
    shipsTo: string[];
    defaultShareImage?: ImageAsset | null;
  };
  navigation: {
    headerContactLabel: string;
    headerContactHref: string;
    allCreationsLabel: string;
    menuLinks: Link[];
    searchSuggestions: string[];
  };
  footer: {
    columns: { title: string; intro: string; links: Link[] }[];
    newsletterTitle: string;
    newsletterText: string;
    /** "{year}" and "{legalName}" are replaced */
    copyright: string;
  };
  productPage: {
    perks: { icon: "truck" | "gift" | "chat"; text: string; href: string }[];
    deliveryTitle: string;
    deliveryText: string;
    naturalNote: string;
  };
};

export type SiteFaq = { q: string; a: string; showOnHome?: boolean };
