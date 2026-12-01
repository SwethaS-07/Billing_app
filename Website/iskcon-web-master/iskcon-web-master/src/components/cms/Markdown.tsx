import Link from "next/link";
import { Fragment, type ReactNode } from "react";

/**
 * Small, safe renderer for admin-written text (no HTML is ever injected):
 *   blank line   → new paragraph
 *   "- item"     → bullet list
 *   **bold**     → <strong>
 *   [label](url) → link (internal paths use next/link)
 */
const INLINE = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

const isSafeHref = (href: string) => href.startsWith("/") || href.startsWith("#") || /^(https?:|mailto:|tel:)/.test(href);

export function Inline({ text, linkClassName }: { text: string; linkClassName?: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={m.index}>{m[1]}</strong>);
    else if (isSafeHref(m[3])) {
      out.push(
        m[3].startsWith("/") || m[3].startsWith("#") ? (
          <Link key={m.index} href={m[3]} className={linkClassName}>
            {m[2]}
          </Link>
        ) : (
          <a key={m.index} href={m[3]} className={linkClassName} rel="noopener noreferrer" target={m[3].startsWith("http") ? "_blank" : undefined}>
            {m[2]}
          </a>
        ),
      );
    } else out.push(m[2]);
    last = m.index + m[0].length;
  }
  out.push(text.slice(last));
  return out.map((p, i) => <Fragment key={i}>{p}</Fragment>);
}

/** Plain-text version (for JSON-LD answers, meta descriptions). */
export const stripInline = (text: string) => text.replace(INLINE, (_m, bold, label) => bold ?? label);

export function Markdown({ text, linkClassName }: { text: string; linkClassName?: string }) {
  const blocks = text.replace(/\r\n/g, "\n").trim().split(/\n{2,}/);
  return blocks.map((block, i) => {
    const lines = block.split("\n");
    if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
      return (
        <ul key={i}>
          {lines.map((l, j) => (
            <li key={j}>
              <Inline text={l.replace(/^\s*[-*]\s+/, "")} linkClassName={linkClassName} />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <p key={i}>
        <Inline text={lines.join(" ")} linkClassName={linkClassName} />
      </p>
    );
  });
}
