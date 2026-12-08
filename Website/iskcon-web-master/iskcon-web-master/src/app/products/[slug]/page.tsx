import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/PageHeader";
import { AddToBag } from "@/components/product/AddToBag";
import { Price } from "@/components/product/Price";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductImage } from "@/components/product/ProductImage";
import { JsonLd } from "@/components/seo/JsonLd";
import { Icon } from "@/components/ui/Icon";
import { Rail } from "@/components/ui/Rail";
import { Inline, Markdown, stripInline } from "@/components/cms/Markdown";
import { getCollection, getProduct, getProducts, getRelatedProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/cms";
import { focal } from "@/lib/image";
import { clip, faqJsonLd, pageMetadata, productJsonLd } from "@/lib/seo";
import styles from "./page.module.css";

export const dynamicParams = true;
export const revalidate = 300;

export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) return {};
  return pageMetadata({
    title: p.seoTitle || p.name,
    description: p.seoDescription || clip(`${p.shortDescription} ${p.description}`),
    path: `/products/${p.slug}`,
    image: p.images[0],
  });
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { slug } = await params;
  const product = await getProduct(slug);
  if (!product) notFound();
  const [collection, related, { site, productPage: copy }] = await Promise.all([getCollection(product.collection), getRelatedProducts(product), getSettings()]);

  return (
    <div className="page">
      <div className={styles.layout}>
        <div className={styles.gallery} aria-label={`${product.name} images`}>
          {product.images.map((img, i) => (
            <figure key={img.src + i} className={styles.figure}>
              <ProductImage
                src={img.src}
                alt={img.alt}
                fill
                sizes="(min-width: 1024px) 60vw, 100vw"
                quality={75}
                loading={i === 0 ? "eager" : "lazy"}
                fetchPriority={i === 0 ? "high" : "auto"}
                title={img.title || undefined}
                style={focal(img)}
              />
            </figure>
          ))}
        </div>

        <aside className={styles.panel}>
          <div className={styles.sticky}>
            <Breadcrumbs
              visible={false}
              items={[
                { name: "All Creations", path: "/collections" },
                ...(collection ? [{ name: collection.name, path: `/collections/${collection.slug}` }] : []),
                { name: product.name, path: `/products/${product.slug}` },
              ]}
            />
            {product.sku && <p className={styles.sku}>{product.sku}</p>}
            <h1 className={styles.name}>{product.name}</h1>
            <Price inr={product.price} className={styles.price} />
            <p className={styles.short}>{product.shortDescription}</p>

            <AddToBag
              slug={product.slug}
              name={product.name}
              price={product.price}
              inStock={product.inStock}
              image={product.images[0].src}
            />

            {copy.perks.length > 0 && (
              <ul className={styles.perks}>
                {copy.perks.map((perk) => (
                  <li key={perk.text}>
                    <Icon name={perk.icon} size={18} />{" "}
                    {perk.href ? (
                      <Link href={perk.href} className="link-underline">
                        {perk.text}
                      </Link>
                    ) : (
                      perk.text
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className={styles.accordions}>
              <details open>
                <summary>Product Details</summary>
                <div className={styles.detailBody}>
                  <Markdown text={product.description} />
                  <dl className={styles.specs}>
                    {product.specs.map((s) => (
                      <div key={s.label}>
                        <dt>{s.label}</dt>
                        <dd>{s.value}</dd>
                      </div>
                    ))}
                  </dl>
                  {copy.naturalNote && <p className={styles.note}>{copy.naturalNote}</p>}
                </div>
              </details>
              {copy.deliveryText && (
                <details>
                  <summary>{copy.deliveryTitle || "Delivery & Returns"}</summary>
                  <div className={styles.detailBody}>
                    <Markdown text={copy.deliveryText} />
                  </div>
                </details>
              )}
              {product.faqs?.map((f) => (
                <details key={f.q}>
                  <summary>{f.q}</summary>
                  <div className={styles.detailBody}>
                    <p>
                      <Inline text={f.a} />
                    </p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className={styles.related} aria-labelledby="related-title">
          <h2 id="related-title" className="section-title">
            You May Also Like
          </h2>
          <Rail label="Related products">
            {related.map((p) => (
              <li key={p.slug}>
                <ProductCard product={p} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 40vw, 72vw" />
              </li>
            ))}
          </Rail>
        </section>
      )}

      <JsonLd data={[productJsonLd(product, site, collection), ...(product.faqs ? [faqJsonLd(product.faqs.map((f) => ({ q: f.q, a: stripInline(f.a) })))] : [])]} />
    </div>
  );
}
