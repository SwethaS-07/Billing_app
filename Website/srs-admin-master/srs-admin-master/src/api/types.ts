export type Role = "admin" | "editor";

export type User = { id: number; name: string; email: string; role: Role; active: boolean; lastLoginAt: string | null };
export type PosDevice = { id: number; name: string; active: boolean; lastUsedAt: string | null; createdAt: string };

export type Media = {
  id: number;
  url: string;
  width: number;
  height: number;
  mime: string;
  sizeBytes: number;
  originalName: string | null;
  alt: string;
  title: string;
  caption: string;
  focalX: number;
  focalY: number;
  createdAt: string;
};

export type Subcategory = { id?: number; name: string; slug: string; description: string; active: boolean; productCount?: number };
export type Faq = { id?: number; question: string; answer: string; active: boolean; showOnHome?: boolean };
export type BrandTile = { id?: number; brandId: number; imageId: number | null; image?: Media | null; brand?: Brand };

export type Category = {
  id: number;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  imageId: number | null;
  image?: Media | null;
  guideIntro: string;
  seoTitle: string;
  seoDescription: string;
  position: number;
  active: boolean;
  subcategories: Subcategory[];
  brandTiles?: BrandTile[];
  faqs?: Faq[];
  productCount?: number;
};

export type Brand = { id: number; name: string; slug: string; description: string; imageId: number | null; image?: Media | null; active: boolean; productCount?: number };

export type ProductImage = { id?: number; mediaId: number; alt: string; media?: Media };
export type ProductSpec = { id?: number; label: string; value: string };

export type Product = {
  id: number;
  name: string;
  slug: string;
  sku: string | null;
  categoryId: number;
  subcategoryId: number | null;
  brandId: number | null;
  price: number;
  stock: number;
  shortDescription: string;
  description: string;
  inStock: boolean;
  isNew: boolean;
  active: boolean;
  showOnWebsite: boolean;
  showInApp: boolean;
  position: number;
  seoTitle: string;
  seoDescription: string;
  images: ProductImage[];
  specs: ProductSpec[];
  faqs?: Faq[];
  category?: { id: number; name: string; slug: string };
  subcategory?: { id: number; name: string; slug: string } | null;
  brand?: { id: number; name: string } | null;
};


export type Paged<T> = { items: T[]; total: number; page: number; pageSize: number };

export type LinkItem = { label: string; href: string };
export type Settings = {
  site: {
    name: string;
    legalName: string;
    tagline: string;
    description: string;
    homeTitle: string;
    keywords: string[];
    email: string;
    phone: string;
    hours: string;
    address: { streetAddress: string; addressLocality: string; addressRegion: string; postalCode: string; addressCountry: string };
    social: { name: string; href: string }[];
    shipsTo: string[];
    defaultShareImageId: number | null;
  };
  navigation: { headerContactLabel: string; headerContactHref: string; allCreationsLabel: string; menuLinks: LinkItem[]; searchSuggestions: string[] };
  footer: { columns: { title: string; intro: string; links: LinkItem[] }[]; newsletterTitle: string; newsletterText: string; copyright: string };
  productPage: { perks: { icon: "truck" | "gift" | "chat"; text: string; href: string }[]; deliveryTitle: string; deliveryText: string; naturalNote: string };
};
