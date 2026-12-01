import { PageHeader } from "@/components/layout/PageHeader";
import styles from "@/components/layout/Prose.module.css";
import { pageMetadata } from "@/lib/seo";
import { getSettings } from "@/lib/cms";

export async function generateMetadata() {
  const { site } = await getSettings();
  return pageMetadata({
    title: "Contact Us — Client Advisors",
    description: `Speak with a Client Advisor about choosing a Shankha, orders, delivery or bespoke requests. Email ${site.email}.`,
    path: "/contact",
  });
}

export default async function ContactPage() {
  const { site } = await getSettings();
  const { address } = site;
  return (
    <div className="page">
      <PageHeader
        title="Contact Us"
        crumbs={[{ name: "Contact Us", path: "/contact" }]}
        intro={<p>Our Client Advisors will help you choose a shell, track an order or arrange a bespoke request.</p>}
      />
      <div className={styles.prose}>
        <div className={styles.contactGrid}>
          <div className={styles.card}>
            <h2>Email</h2>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </div>
          <div className={styles.card}>
            <h2>Phone</h2>
            <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a>
          </div>
          <div className={styles.card}>
            <h2>Address</h2>
            <address style={{ fontStyle: "normal" }}>
              {site.legalName}
              <br />
              {address.streetAddress}, {address.addressLocality}
              <br />
              {address.addressRegion} {address.postalCode}, India
            </address>
          </div>
          <div className={styles.card}>
            <h2>Hours</h2>
            <p>{site.hours}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
