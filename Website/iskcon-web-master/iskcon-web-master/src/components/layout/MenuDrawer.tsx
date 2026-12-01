"use client";

import Link from "next/link";
import { Drawer } from "@/components/ui/Drawer";
import { closePanel } from "@/lib/store";
import type { Collection } from "@/lib/types";
import styles from "./MenuDrawer.module.css";

export default function MenuDrawer({
  open,
  collections,
  links,
  allLabel,
}: {
  open: boolean;
  collections: Pick<Collection, "slug" | "name" | "tagline">[];
  /** Secondary links, edited in the admin (Navigation settings) */
  links: { label: string; href: string }[];
  allLabel: string;
}) {
  return (
    <Drawer open={open} side="left" label="Main menu">
      <nav aria-label="Collections">
        <ul className={styles.primary}>
          <li>
            <Link href="/collections" onClick={closePanel} className={styles.primaryLink}>
              {allLabel || "All Creations"}
            </Link>
          </li>
          {collections.map((c) => (
            <li key={c.slug}>
              <Link href={`/collections/${c.slug}`} onClick={closePanel} className={styles.primaryLink}>
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label="Information">
        <ul className={styles.secondary}>
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} onClick={closePanel} className={styles.secondaryLink}>
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </Drawer>
  );
}
