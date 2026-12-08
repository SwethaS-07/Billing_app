# Iskcon Backend (API)

Node.js · Express 5 · Sequelize 6 · PostgreSQL · TypeScript. Serves the website (public, read-only) and the admin portal (JWT).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API with reload on change (`tsx watch`) |
| `npm run migrate` / `migrate:down` | Apply / revert schema migrations (Umzug, tracked in `migrations`) |
| `npm run seed` | First admin user + the website's current content (only into an empty catalog) |
| `npm run seed -- --reset` | Wipe content tables and media, then seed again (keeps users) |
| `npm run build` / `start` | Compile to `dist/` and run in production |
| `npm run typecheck` | Type-check only |

Seed content comes from the website: `cd ../iskcon-web && npm run export:content` writes `src/seed/content.json`.

## Data model

```
categories ─┬─< subcategories            optional per category, ordered (tabs)
            ├─< category_brands >─ brands brand tiles per category, ordered, own image
            └─< products ─┬─< product_images >─ media   gallery, ordered, alt override
                          └─< product_specs              ordered
faqs        scope: site | category | product, ordered
settings    key → JSON (site, navigation, footer, productPage)
media       URL + size + alt + title + focal point (object storage holds the file)
users       admin | editor
pos_devices ─┬─< sales ─< sale_items >─ products (transactional POS billing and stock deduction)
products.stock                 nonnegative available quantity
products.show_on_website       website visibility
products.show_in_app           Flutter billing visibility
products.sku                   optional, unique when present
```

Every visible list has an explicit `position` set by drag-and-drop in the admin.
Deleting is safe by design: a category with products cannot be deleted; removing a sub-category or brand
keeps its products (unassigned); an image in use cannot be deleted (replace the file instead).

## API

Public: `GET /api/v1/public/{site,collections,products,app-products,faqs}` — product feeds are independently filtered by website and Flutter visibility, in admin order.

Admin (Bearer token): `/api/v1/admin/…`
`auth/login`, `auth/me`, `auth/change-password`, `dashboard`, `revalidate`,
`media` (upload multipart `files`, `PATCH` details/focal point, `POST :id/replace`, `DELETE`),
`categories` (`PUT reorder`), `brands`, `products` (`PUT reorder`, `PATCH bulk`, `POST :id/duplicate`),
`faqs`, `settings/:key`, `users` (admin only), `pos-devices` (admin only: issue, list and revoke device tokens).

POS devices authenticate with their issued bearer token. `POST /api/v1/pos/sales`
accepts a UUID bill ID and item quantities, verifies available stock, and saves
the bill/items while decrementing stock in one PostgreSQL transaction. Repeating
the same bill ID and payload is idempotent; reusing it with different details is
rejected.

## Media storage

`STORAGE_DRIVER` is required. Use `local` only for explicit local development; production refuses
anything except `s3`. `STORAGE_DRIVER=s3` uses the existing Supabase Storage S3-compatible driver
and the public `product-image` bucket.
Set `S3_ENDPOINT` to `https://<project-ref>.supabase.co/storage/v1/s3`, `S3_BUCKET=product-image`,
`S3_REGION` to the Supabase project region, and `S3_PUBLIC_URL` to
`https://<project-ref>.supabase.co/storage/v1/object/public/product-image`. The public URL must be HTTPS;
Supabase bucket visibility controls public reads (the S3 driver does not send an ACL).
Uploads are rotated per EXIF, capped at 2400 px and converted to WebP before upload; only the URL and metadata go to the database.
`STORAGE_DRIVER=local` writes to `./uploads` (served at `/uploads`) for development. Set
`LOCAL_PUBLIC_URL` explicitly when exposing those development uploads to another device or service.

## Website refresh

After every write the API calls `POST {WEB_URL}/api/revalidate` with `x-revalidate-secret` (debounced 400 ms).
The website expires its `cms` cache tag so the next page view shows the change.
