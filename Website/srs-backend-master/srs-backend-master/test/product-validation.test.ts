import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_URL ??= "postgres://test:test@localhost:5432/test";
process.env.JWT_SECRET ??= "test-jwt-secret-that-is-never-used";
process.env.STORAGE_DRIVER ??= "local";

const [
  { Product },
  { productBody },
  { posProductBody },
  { normalizeMediaUrl },
  { ingestImageBatch },
  {
    assertProductionMediaUrl,
    supabaseObjectUrl,
    supabasePublicBaseUrl,
  },
] = await Promise.all([
  import("../src/models/index.js"),
  import("../src/routes/admin/products.js"),
  import("../src/routes/pos.js"),
  import("../src/services/public.js"),
  import("../src/services/media.js"),
  import("../src/services/storage/supabase-url.js"),
]);

const requiredProductFields = {
  name: "Product",
  slug: "product",
  categoryId: 1,
  price: 10,
  stock: 0,
};

test("product validation normalizes missing and blank SKUs to null", () => {
  assert.equal(productBody.parse(requiredProductFields).sku, null);
  assert.equal(
    productBody.parse({ ...requiredProductFields, sku: "  " }).sku,
    null,
  );
  assert.equal(
    productBody.parse({ ...requiredProductFields, sku: "  ABC-1 " }).sku,
    "ABC-1",
  );
});

test("product visibility settings are independent and default on", () => {
  const attributes = Product.getAttributes();
  assert.equal(attributes.showOnWebsite.defaultValue, true);
  assert.equal(attributes.showInApp.defaultValue, true);

  for (const [website, app] of [
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ]) {
    const parsed = productBody.parse({
      ...requiredProductFields,
      showOnWebsite: website,
      showInApp: app,
    });
    assert.equal(parsed.showOnWebsite, website);
    assert.equal(parsed.showInApp, app);
  }
});

test("SKU remains unique when supplied but allows null values", () => {
  const sku = Product.getAttributes().sku;
  assert.equal(sku.allowNull, true);
  assert.equal(sku.unique, true);
});

test("public media URLs rebase localhost uploads and preserve unrelated URLs", () => {
  const publicBase = "https://arunijone-backend.onrender.com/uploads";
  const legacyLocalUrl = "http://localhost:4000/uploads/2026/12/product.webp";
  assert.equal(
    normalizeMediaUrl(legacyLocalUrl, publicBase),
    "https://arunijone-backend.onrender.com/uploads/2026/12/product.webp",
  );
  assert.equal(
    normalizeMediaUrl("http://127.0.0.1/uploads/product.webp", publicBase),
    "https://arunijone-backend.onrender.com/uploads/product.webp",
  );
  assert.equal(
    normalizeMediaUrl("https://cdn.example.test/product.webp", publicBase),
    "https://cdn.example.test/product.webp",
  );
  assert.equal(
    normalizeMediaUrl(
      "https://project.supabase.co/storage/v1/object/public/product-image/product.webp",
      publicBase,
    ),
    "https://project.supabase.co/storage/v1/object/public/product-image/product.webp",
  );
  assert.equal(
    normalizeMediaUrl("http://localhost:4000/other/product.webp", publicBase),
    "http://localhost:4000/other/product.webp",
  );
});

test("new upload URLs target the matching Supabase public bucket and object key", () => {
  const endpoint = "https://project.supabase.co/storage/v1/s3";
  const publicUrl =
    "https://project.supabase.co/storage/v1/object/public/product-image";
  const base = supabasePublicBaseUrl(endpoint, publicUrl, "product-image");
  const objectUrl = supabaseObjectUrl(
    base,
    "media/2026/12/product-image-a1b2c3d4.webp",
  );

  assert.equal(
    objectUrl,
    "https://project.supabase.co/storage/v1/object/public/product-image/media/2026/12/product-image-a1b2c3d4.webp",
  );
  assertProductionMediaUrl(objectUrl, publicUrl);
});

test("production upload URL validation rejects localhost and mismatched hosts", () => {
  const publicUrl =
    "https://project.supabase.co/storage/v1/object/public/product-image";
  assert.throws(
    () =>
      assertProductionMediaUrl(
        "http://localhost:4000/uploads/product.webp",
        publicUrl,
      ),
    /non-public URL/,
  );
  assert.throws(
    () =>
      assertProductionMediaUrl(
        "https://other.supabase.co/storage/v1/object/public/product-image/product.webp",
        publicUrl,
      ),
    /non-public URL/,
  );
});

test("Supabase URL configuration rejects non-Supabase and mismatched endpoints", () => {
  assert.throws(
    () =>
      supabasePublicBaseUrl(
        "https://storage.example.test/storage/v1/s3",
        "https://storage.example.test/storage/v1/object/public/product-image",
        "product-image",
      ),
    /same HTTPS Supabase project/,
  );
  assert.throws(
    () =>
      supabasePublicBaseUrl(
        "https://project.supabase.co/storage/v1/s3",
        "https://other.supabase.co/storage/v1/object/public/product-image",
        "product-image",
      ),
    /same HTTPS Supabase project/,
  );
});

test("batch upload reports successful files when another file fails", async () => {
  const files = [
    { originalname: "first.webp" },
    { originalname: "broken.webp" },
    { originalname: "last.webp" },
  ];
  const result = await ingestImageBatch(files, async (file) => {
    if (file.originalname === "broken.webp") {
      throw new Error("storage unavailable");
    }
    return `https://project.supabase.co/${file.originalname}`;
  });

  assert.deepEqual(result.uploaded, [
    "https://project.supabase.co/first.webp",
    "https://project.supabase.co/last.webp",
  ]);
  assert.equal(result.failed.length, 1);
  assert.equal(result.failed[0].fileName, "broken.webp");
  assert.match(String(result.failed[0].error), /storage unavailable/);
});

test("name, category, price, and stock remain required", () => {
  for (const field of ["name", "categoryId", "price", "stock"] as const) {
    const invalid: Record<string, unknown> = { ...requiredProductFields };
    delete invalid[field];
    assert.throws(() => productBody.parse(invalid), {
      name: "ZodError",
    });
  }
});

test("POS product creation accepts an optional barcode and coerces multipart price", () => {
  const parsed = posProductBody.parse({
    name: " milk biscuit ",
    barcode: " 8901063012981 ",
    price: "150",
    collectionSlug: "groceries",
  });
  assert.equal(parsed.name, "milk biscuit");
  assert.equal(parsed.barcode, "8901063012981");
  assert.equal(parsed.price, 150);
});

test("POS product creation rejects missing categories and invalid prices", () => {
  assert.throws(
    () =>
      posProductBody.parse({
        name: "milk biscuit",
        barcode: "",
        price: "150",
      }),
    { name: "ZodError" },
  );
  assert.throws(
    () =>
      posProductBody.parse({
        name: "milk biscuit",
        barcode: "",
        price: "not-a-price",
        collectionSlug: "groceries",
      }),
    { name: "ZodError" },
  );
});
