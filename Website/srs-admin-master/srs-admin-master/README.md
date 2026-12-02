# Iskcon Admin Portal

React 19 · Vite · TypeScript · Ant Design · TanStack Query · dnd-kit.

```bash
cp .env.example .env.local   # VITE_API_URL, VITE_WEB_URL
npm install
npm run dev                  # http://localhost:5173
npm run build                # static files in dist/ (host on any static server / CDN)
```

## Screens

| Menu | What you can change |
| --- | --- |
| Dashboard | Counts, last website refresh, “Refresh website now” |
| Categories | Order (drag), name, URL, image, description, visibility; **optional** sub-categories (order, visibility); brand tiles; guide text and questions; SEO |
| Products | Filter/search, drag order inside a category, bulk show/hide/stock/new, duplicate; editor with category + optional sub-category, brand, price, flags, image gallery (drag order, alt text), specifications, questions, SEO |
| Brands | Brand names and default tile images |
| Questions | Site questions (Q&A page) and which appear on the home page |
| Media library | Upload, search, alt text, title, caption, **focal point** (controls cropping on the website), replace file, see where an image is used |
| Settings | Site & contact details, social links, shipping countries, header/menu links, search suggestions, footer columns, product-page copy |
| Users | Administrators and editors; issue and revoke Flutter POS device tokens (admin only) |

Rich text fields accept: blank line = paragraph, `- ` = bullet, `**bold**`, `[link](/path)`.
Drag handles also work with the keyboard: focus the handle, press Space, use the arrow keys, press Space.
