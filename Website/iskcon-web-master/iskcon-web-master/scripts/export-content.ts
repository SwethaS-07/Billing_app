/**
 * Writes the storefront's built-in content to the backend seed file, so a fresh database
 * starts with exactly what the site shows today.
 *   npm run export:content
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { collections, products } from "../src/lib/data/catalog";
import { defaultFaqs, defaultSettings } from "../src/lib/data/content";

const out = path.resolve(__dirname, "../../Iskcon-backend/src/seed/content.json");
writeFileSync(
  out,
  JSON.stringify({ settings: defaultSettings, faqs: defaultFaqs, collections, products }, null, 2),
);
console.log(`Wrote ${collections.length} collections, ${products.length} products → ${out}`);
