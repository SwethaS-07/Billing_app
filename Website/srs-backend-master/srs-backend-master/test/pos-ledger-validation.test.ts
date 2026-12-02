import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_URL ??= "postgres://test:test@localhost:5432/test";
process.env.JWT_SECRET ??= "test-jwt-secret-that-is-never-used";

const [{ PosCustomer, Sale, SalePayment }, { paymentBody, saleBody, salesQuery }] =
  await Promise.all([
    import("../src/models/index.js"),
    import("../src/routes/pos.js"),
  ]);

const sale = {
  billId: "7b0b1019-8be3-4f4a-9b64-4c7a6dd7b90f",
  paymentMethod: "cash",
  amountPaid: 8,
  items: [
    {
      productSlug: "eggs",
      name: "Eggs",
      quantity: 2,
      unitPrice: 10,
    },
  ],
};

test("POS sale accepts optional customer details without requiring an SKU or barcode", () => {
  assert.equal(saleBody.parse(sale).customer, undefined);
  assert.deepEqual(
    saleBody.parse({
      ...sale,
      customer: { name: "Customer", phone: "+91 (98765) 43210" },
    }).customer,
    { name: "Customer", phone: "+91 (98765) 43210" },
  );
});

test("POS sale rejects incomplete customer identity", () => {
  assert.throws(() =>
    saleBody.parse({
      ...sale,
      customer: { name: "Customer", phone: "" },
    }),
  );
});

test("payment requests require an idempotency key and a positive currency amount", () => {
  assert.equal(
    paymentBody.parse({
      idempotencyKey: "93833f78-a284-48a5-b873-5085825c65e8",
      amount: 10.25,
    }).amount,
    10.25,
  );
  assert.throws(() =>
    paymentBody.parse({
      idempotencyKey: "93833f78-a284-48a5-b873-5085825c65e8",
      amount: 0,
    }),
  );
});

test("sale history accepts explicit offset-aware date ranges only", () => {
  assert.equal(
    salesQuery.parse({
      from: "2026-12-01T00:00:00+05:30",
      to: "2026-12-02T00:00:00+05:30",
    }).from,
    "2026-12-01T00:00:00+05:30",
  );
  assert.throws(() =>
    salesQuery.parse({
      from: "2026-12-02T00:00:00Z",
      to: "2026-12-01T00:00:00Z",
    }),
  );
  assert.throws(() =>
    salesQuery.parse({ from: "2026-12-01T00:00:00Z" }),
  );
});

test("customer and payment models retain phone uniqueness and payment idempotency", () => {
  assert.equal(PosCustomer.getAttributes().phoneNormalized.unique, true);
  assert.equal(Sale.getAttributes().customerId.allowNull, true);
  assert.equal(SalePayment.getAttributes().idempotencyKey.unique, true);
  assert.equal(SalePayment.getAttributes().paymentMethod.allowNull, true);
});
