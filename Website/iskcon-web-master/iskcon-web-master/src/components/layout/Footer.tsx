import Link from "next/link";
import { Logo } from "@/components/layout/Logo";
import { CurrencySelect } from "@/components/layout/CurrencySelect";
import { NewsletterForm } from "@/components/layout/NewsletterForm";
import { Inline } from "@/components/cms/Markdown";
import type { SiteSettings } from "@/lib/cms-types";
import styles from "./Footer.module.css";

/** Footer columns, sign-up copy, social links and copyright — all edited in the admin (Footer settings). */
export function Footer({ site, footer }: { site: SiteSettings["site"]; footer: SiteSettings["footer"] }) {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.grid}`}>
        {footer.columns.map((col) => (
          <nav key={col.title} aria-label={col.title} className={styles.col}>
            <h2 className={styles.heading}>{col.title}</h2>
            {col.intro && (
              <p className={styles.intro}>
                <Inline text={col.intro} />
              </p>
            )}
            <ul>
              {col.links.map((l) => (
                <li key={`${l.label}-${l.href}`}>
                  <Link href={l.href} className={styles.link}>
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
        <div className={styles.col}>
          <h2 className={styles.heading}>{footer.newsletterTitle}</h2>
          {footer.newsletterText && <p className={styles.intro}>{footer.newsletterText}</p>}
          <NewsletterForm />
        </div>
      </div>

      <div className={`container ${styles.bottom}`}>
        <CurrencySelect />
        <ul className={styles.social}>
          {site.social.map(({ name, href }) => (
            <li key={name}>
              <a href={href} target="_blank" rel="noopener noreferrer" className={styles.link}>
                {name}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className={styles.brand}>
        <Logo name={site.name} className={styles.brandLogo} />
        <p className={styles.legal}>
          {footer.copyright.replace("{year}", String(new Date().getFullYear())).replace("{legalName}", site.legalName)}
        </p>
      </div>
    </footer>
  );
}
