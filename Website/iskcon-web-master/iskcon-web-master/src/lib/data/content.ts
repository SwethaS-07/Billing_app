/**
 * Default site settings and questions — identical to what the storefront showed before the CMS.
 * Used (1) as the fallback when API_URL is not set or the API is unreachable,
 * and (2) as seed data for the backend (`npm run export:content`).
 * Placeholder copy: verify every claim before launch.
 */
import type { SiteFaq, SiteSettings } from "@/lib/cms-types";
import { IMAGES, siteFaqs as catalogFaqs } from "@/lib/data/catalog";

export const defaultSettings: SiteSettings = {
  site: {
    name: "Shankha",
    legalName: "Shankha by ISKCON",
    tagline: "Sacred Conch & Sea Shells",
    description:
      "Hand-selected sacred conch shells (Shankha), cowries and collector sea shells from the coasts of India — prepared for puja, kirtan and heritage collections, and shipped worldwide.",
    homeTitle: "Shankha by ISKCON — Sacred Conch Shells, Shankha & Cowries | Shipped Worldwide",
    keywords: ["shankha", "conch shell", "puja shankha", "blowing conch", "cowrie shells", "sea shells online", "ISKCON", "sacred conch", "buy conch shell India"],
    email: "care@example.com",
    phone: "+91 00000 00000",
    hours: "Monday – Saturday, 10:00 – 18:00 IST",
    address: {
      streetAddress: "Hare Krishna Hill",
      addressLocality: "Bengaluru",
      addressRegion: "Karnataka",
      postalCode: "560010",
      addressCountry: "IN",
    },
    social: [
      { name: "Instagram", href: "https://www.instagram.com/" },
      { name: "Youtube", href: "https://www.youtube.com/" },
      { name: "Facebook", href: "https://www.facebook.com/" },
    ],
    shipsTo: ["IN", "US", "GB", "AE", "CA", "AU", "SG", "DE", "FR", "NL"],
    defaultShareImage: IMAGES.silverShankha,
  },
  navigation: {
    headerContactLabel: "Contact Us",
    headerContactHref: "/contact",
    allCreationsLabel: "All Creations",
    menuLinks: [
      { href: "/our-story", label: "Our Story" },
      { href: "/faq", label: "Questions & Answers" },
      { href: "/shipping-returns", label: "Shipping & Returns" },
      { href: "/contact", label: "Contact Us" },
    ],
    searchSuggestions: ["Shankha", "Blowing conch", "Cowrie", "Nautilus", "Silver"],
  },
  footer: {
    columns: [
      {
        title: "Help",
        intro: "Our Client Advisors are available by phone at +91 00000 00000 or by email.",
        links: [
          { href: "/faq", label: "Questions & Answers" },
          { href: "/shipping-returns", label: "Shipping & Returns" },
          { href: "/contact", label: "Contact Us" },
        ],
      },
      {
        title: "Services",
        intro: "",
        links: [
          { href: "/our-story#care", label: "Shell Care" },
          { href: "/our-story#gifting", label: "The Art of Gifting" },
          { href: "/contact", label: "Bespoke Requests" },
        ],
      },
      {
        title: "About",
        intro: "",
        links: [
          { href: "/our-story", label: "Our Story" },
          { href: "/collections", label: "All Creations" },
          { href: "/collections/sacred-shankha", label: "The Sacred Shankha" },
        ],
      },
    ],
    newsletterTitle: "Email Sign-Up",
    newsletterText: "Be the first to hear about new arrivals, festival editions and the stories behind each shell.",
    copyright: "© {year} {legalName}. All rights reserved.",
  },
  productPage: {
    perks: [
      { icon: "truck", text: "Tracked, insured delivery in India and worldwide", href: "" },
      { icon: "gift", text: "Cloth-wrapped in a signature gift box", href: "" },
      { icon: "chat", text: "Ask a Client Advisor", href: "/contact" },
    ],
    deliveryTitle: "Delivery & Returns",
    deliveryText:
      "Ships in 1–3 working days. India: 3–7 working days. International: 7–14 working days, tracked and insured. Unused items may be returned within 14 days. [Learn more](/shipping-returns)",
    naturalNote: "Each shell is natural, so size, colour and markings vary slightly from the photographs.",
  },
};

export const defaultFaqs: SiteFaq[] = catalogFaqs.map((f, i) => ({ ...f, showOnHome: i < 4 }));
