import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_URL ??= "postgres://test:test@localhost:5432/test";
process.env.JWT_SECRET ??= "test-jwt-secret-that-is-never-used";

const [{ Product }, { productBody }] = await Promise.all([
  import("../src/models/index.js"),
  import("../src/routes/admin/products.js"),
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

test("name, category, price, and stock remain required", () => {
  for (const field of ["name", "categoryId", "price", "stock"] as const) {
    const invalid: Record<string, unknown> = { ...requiredProductFields };
    delete invalid[field];
    assert.throws(() => productBody.parse(invalid), {
      name: "ZodError",
    });
  }
});
