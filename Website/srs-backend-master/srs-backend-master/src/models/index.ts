/**
 * Data model.
 *
 *  categories ─┬─< subcategories            (optional per category, ordered)
 *              ├─< category_brands >─ brands (brand tiles shown on a category, ordered, own image)
 *              └─< products ─┬─< product_images >─ media
 *                            └─< product_specs
 *  faqs        (scope: site | category | product, ordered)
 *  settings    (key → JSON: site, navigation, footer, product page copy…)
 *  media       (object-storage URL + dimensions, alt, title, focal point)
 *  users       (admin / editor)
 *
 * Every list a visitor sees is ordered by an explicit `position` column the admin controls.
 */
import {
  DataTypes,
  Model,
  type CreationOptional,
  type ForeignKey,
  type InferAttributes,
  type InferCreationAttributes,
  type NonAttribute,
} from "sequelize";
import { sequelize } from "../db/sequelize.js";

const position = { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 };
const active = { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true };

/* ------------------------------------------------------------------ users */

export type Role = "admin" | "editor";

export class User extends Model<InferAttributes<User>, InferCreationAttributes<User>> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare email: string;
  declare passwordHash: string;
  declare role: CreationOptional<Role>;
  declare active: CreationOptional<boolean>;
  declare lastLoginAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  toSafeJSON() {
    const { passwordHash: _omit, ...rest } = this.get({ plain: true });
    return rest;
  }
}

User.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    email: { type: DataTypes.STRING(254), allowNull: false, unique: true, set(v: string) { this.setDataValue("email", v.trim().toLowerCase()); } },
    passwordHash: { type: DataTypes.STRING(100), allowNull: false },
    role: { type: DataTypes.ENUM("admin", "editor"), allowNull: false, defaultValue: "editor" },
    active,
    lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "users" },
);

/* ------------------------------------------------------------------ media */

export class Media extends Model<InferAttributes<Media>, InferCreationAttributes<Media>> {
  declare id: CreationOptional<number>;
  /** Object-storage key (or local path) — used to delete the file */
  declare storageKey: string;
  /** Public URL served to the website */
  declare url: string;
  declare width: number;
  declare height: number;
  declare mime: string;
  declare sizeBytes: number;
  declare originalName: string | null;
  /** Accessibility + SEO text */
  declare alt: CreationOptional<string>;
  /** Image title (shown on hover, used in image sitemaps) */
  declare title: CreationOptional<string>;
  declare caption: CreationOptional<string>;
  /** Focal point in percent (0–100). The website crops around it (CSS object-position). */
  declare focalX: CreationOptional<number>;
  declare focalY: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Media.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    storageKey: { type: DataTypes.STRING(512), allowNull: false, unique: true },
    url: { type: DataTypes.STRING(1024), allowNull: false },
    width: { type: DataTypes.INTEGER, allowNull: false },
    height: { type: DataTypes.INTEGER, allowNull: false },
    mime: { type: DataTypes.STRING(80), allowNull: false },
    sizeBytes: { type: DataTypes.INTEGER, allowNull: false },
    originalName: { type: DataTypes.STRING(255), allowNull: true },
    alt: { type: DataTypes.STRING(300), allowNull: false, defaultValue: "" },
    title: { type: DataTypes.STRING(300), allowNull: false, defaultValue: "" },
    caption: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    focalX: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 50, validate: { min: 0, max: 100 } },
    focalY: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 50, validate: { min: 0, max: 100 } },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "media" },
);

/* ------------------------------------------------------------- categories */

export class Category extends Model<InferAttributes<Category>, InferCreationAttributes<Category>> {
  declare id: CreationOptional<number>;
  declare slug: string;
  declare name: string;
  declare tagline: CreationOptional<string>;
  declare description: CreationOptional<string>;
  declare imageId: ForeignKey<Media["id"]> | null;
  /** Long-form copy under the listing (supports [label](/path) links) */
  declare guideIntro: CreationOptional<string>;
  declare seoTitle: CreationOptional<string>;
  declare seoDescription: CreationOptional<string>;
  declare position: CreationOptional<number>;
  declare active: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare image?: NonAttribute<Media | null>;
  declare subcategories?: NonAttribute<Subcategory[]>;
  declare brandTiles?: NonAttribute<CategoryBrand[]>;
}

Category.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    slug: { type: DataTypes.STRING(140), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(140), allowNull: false },
    tagline: { type: DataTypes.STRING(200), allowNull: false, defaultValue: "" },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    imageId: { type: DataTypes.INTEGER, allowNull: true },
    guideIntro: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    seoTitle: { type: DataTypes.STRING(200), allowNull: false, defaultValue: "" },
    seoDescription: { type: DataTypes.STRING(320), allowNull: false, defaultValue: "" },
    position,
    active,
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "categories", indexes: [{ fields: ["position"] }] },
);

/* ---------------------------------------------------------- subcategories */

export class Subcategory extends Model<InferAttributes<Subcategory>, InferCreationAttributes<Subcategory>> {
  declare id: CreationOptional<number>;
  declare categoryId: ForeignKey<Category["id"]>;
  declare slug: string;
  declare name: string;
  declare description: CreationOptional<string>;
  declare position: CreationOptional<number>;
  declare active: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Subcategory.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    categoryId: { type: DataTypes.INTEGER, allowNull: false },
    slug: { type: DataTypes.STRING(140), allowNull: false },
    name: { type: DataTypes.STRING(140), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    position,
    active,
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: "subcategories",
    // slug is unique within its category ("gold-rings" may exist under two categories)
    indexes: [{ unique: true, fields: ["category_id", "slug"] }],
  },
);

/* ----------------------------------------------------------------- brands */

export class Brand extends Model<InferAttributes<Brand>, InferCreationAttributes<Brand>> {
  declare id: CreationOptional<number>;
  declare slug: string;
  declare name: string;
  declare description: CreationOptional<string>;
  declare imageId: ForeignKey<Media["id"]> | null;
  declare active: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare image?: NonAttribute<Media | null>;
}

Brand.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    slug: { type: DataTypes.STRING(140), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(140), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    imageId: { type: DataTypes.INTEGER, allowNull: true },
    active,
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "brands" },
);

/** A brand tile shown on a category page (its own image + order per category). */
export class CategoryBrand extends Model<InferAttributes<CategoryBrand>, InferCreationAttributes<CategoryBrand>> {
  declare id: CreationOptional<number>;
  declare categoryId: ForeignKey<Category["id"]>;
  declare brandId: ForeignKey<Brand["id"]>;
  /** Overrides the brand's default image on this category */
  declare imageId: ForeignKey<Media["id"]> | null;
  declare position: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare brand?: NonAttribute<Brand>;
  declare image?: NonAttribute<Media | null>;
}

CategoryBrand.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    categoryId: { type: DataTypes.INTEGER, allowNull: false },
    brandId: { type: DataTypes.INTEGER, allowNull: false },
    imageId: { type: DataTypes.INTEGER, allowNull: true },
    position,
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "category_brands", indexes: [{ unique: true, fields: ["category_id", "brand_id"] }] },
);

/* --------------------------------------------------------------- products */

export class Product extends Model<InferAttributes<Product>, InferCreationAttributes<Product>> {
  declare id: CreationOptional<number>;
  declare slug: string;
  declare sku: string | null;
  declare name: string;
  declare categoryId: ForeignKey<Category["id"]>;
  /** Optional: a product may sit directly under its category */
  declare subcategoryId: ForeignKey<Subcategory["id"]> | null;
  declare brandId: ForeignKey<Brand["id"]> | null;
  /** Base price in INR */
  declare price: number;
  declare stock: CreationOptional<number>;
  declare shortDescription: CreationOptional<string>;
  declare description: CreationOptional<string>;
  declare inStock: CreationOptional<boolean>;
  declare isNew: CreationOptional<boolean>;
  declare active: CreationOptional<boolean>;
  declare showOnWebsite: CreationOptional<boolean>;
  declare showInApp: CreationOptional<boolean>;
  declare position: CreationOptional<number>;
  declare seoTitle: CreationOptional<string>;
  declare seoDescription: CreationOptional<string>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare category?: NonAttribute<Category>;
  declare subcategory?: NonAttribute<Subcategory | null>;
  declare brand?: NonAttribute<Brand | null>;
  declare images?: NonAttribute<ProductImage[]>;
  declare specs?: NonAttribute<ProductSpec[]>;
}

Product.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    slug: { type: DataTypes.STRING(160), allowNull: false, unique: true },
    sku: { type: DataTypes.STRING(64), allowNull: true, unique: true },
    name: { type: DataTypes.STRING(200), allowNull: false },
    categoryId: { type: DataTypes.INTEGER, allowNull: false },
    subcategoryId: { type: DataTypes.INTEGER, allowNull: true },
    brandId: { type: DataTypes.INTEGER, allowNull: true },
    price: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      // DECIMAL comes back from pg as a string — expose a number
      get() {
        return Number(this.getDataValue("price"));
      },
    },
    stock: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      validate: { min: 0, max: 2_147_483_647 },
    },
    shortDescription: { type: DataTypes.STRING(500), allowNull: false, defaultValue: "" },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: "" },
    inStock: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    isNew: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    active,
    showOnWebsite: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    showInApp: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    position,
    seoTitle: { type: DataTypes.STRING(200), allowNull: false, defaultValue: "" },
    seoDescription: { type: DataTypes.STRING(320), allowNull: false, defaultValue: "" },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "products", indexes: [{ fields: ["category_id", "position"] }, { fields: ["subcategory_id"] }] },
);

export class ProductImage extends Model<InferAttributes<ProductImage>, InferCreationAttributes<ProductImage>> {
  declare id: CreationOptional<number>;
  declare productId: ForeignKey<Product["id"]>;
  declare mediaId: ForeignKey<Media["id"]>;
  /** Overrides the media alt text for this product */
  declare alt: CreationOptional<string>;
  declare position: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare media?: NonAttribute<Media>;
}

ProductImage.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    productId: { type: DataTypes.INTEGER, allowNull: false },
    mediaId: { type: DataTypes.INTEGER, allowNull: false },
    alt: { type: DataTypes.STRING(300), allowNull: false, defaultValue: "" },
    position,
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "product_images" },
);

export class ProductSpec extends Model<InferAttributes<ProductSpec>, InferCreationAttributes<ProductSpec>> {
  declare id: CreationOptional<number>;
  declare productId: ForeignKey<Product["id"]>;
  declare label: string;
  declare value: string;
  declare position: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

ProductSpec.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    productId: { type: DataTypes.INTEGER, allowNull: false },
    label: { type: DataTypes.STRING(120), allowNull: false },
    value: { type: DataTypes.STRING(300), allowNull: false },
    position,
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "product_specs" },
);

/* --------------------------------------------------------------- POS sales */

export class PosDevice extends Model<InferAttributes<PosDevice>, InferCreationAttributes<PosDevice>> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare tokenHash: string;
  declare active: CreationOptional<boolean>;
  declare lastUsedAt: Date | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

PosDevice.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    tokenHash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    lastUsedAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "pos_devices" },
);

export class Sale extends Model<InferAttributes<Sale>, InferCreationAttributes<Sale>> {
  declare id: CreationOptional<number>;
  declare billId: string;
  declare requestHash: string;
  declare posDeviceId: ForeignKey<PosDevice["id"]>;
  declare customerId: ForeignKey<PosCustomer["id"]> | null;
  declare ledgered: CreationOptional<boolean>;
  declare paymentMethod: "cash" | "qr";
  declare total: number;
  declare amountPaid: number;
  declare pendingAmount: number;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare items?: NonAttribute<SaleItem[]>;
  declare payments?: NonAttribute<SalePayment[]>;
  declare customer?: NonAttribute<PosCustomer | null>;
}

Sale.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    billId: { type: DataTypes.UUID, allowNull: false, unique: true },
    requestHash: { type: DataTypes.STRING(64), allowNull: false },
    posDeviceId: { type: DataTypes.INTEGER, allowNull: false },
    customerId: { type: DataTypes.INTEGER, allowNull: true },
    ledgered: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    paymentMethod: { type: DataTypes.STRING(20), allowNull: false },
    total: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return Number(this.getDataValue("total"));
      },
    },
    amountPaid: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return Number(this.getDataValue("amountPaid"));
      },
    },
    pendingAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return Number(this.getDataValue("pendingAmount"));
      },
    },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "sales", indexes: [{ unique: true, fields: ["bill_id"] }] },
);

export class PosCustomer extends Model<
  InferAttributes<PosCustomer>,
  InferCreationAttributes<PosCustomer>
> {
  declare id: CreationOptional<number>;
  declare name: string;
  declare phone: string;
  declare phoneNormalized: string;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare sales?: NonAttribute<Sale[]>;
}

PosCustomer.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(200), allowNull: false },
    phone: { type: DataTypes.STRING(40), allowNull: false },
    phoneNormalized: { type: DataTypes.STRING(15), allowNull: false, unique: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "pos_customers" },
);

export class SalePayment extends Model<
  InferAttributes<SalePayment>,
  InferCreationAttributes<SalePayment>
> {
  declare id: CreationOptional<number>;
  declare saleId: ForeignKey<Sale["id"]>;
  declare idempotencyKey: string;
  declare amount: number;
  declare paymentMethod: "cash" | "qr" | null;
  declare paidAt: Date;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare sale?: NonAttribute<Sale>;
}

SalePayment.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    saleId: { type: DataTypes.INTEGER, allowNull: false },
    idempotencyKey: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return Number(this.getDataValue("amount"));
      },
    },
    paymentMethod: { type: DataTypes.STRING(20), allowNull: true },
    paidAt: { type: DataTypes.DATE, allowNull: false },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "sale_payments", indexes: [{ fields: ["sale_id", "paid_at"] }] },
);

export class SaleItem extends Model<InferAttributes<SaleItem>, InferCreationAttributes<SaleItem>> {
  declare id: CreationOptional<number>;
  declare saleId: ForeignKey<Sale["id"]>;
  declare productId: ForeignKey<Product["id"]> | null;
  declare productSlug: string | null;
  declare name: string;
  declare quantity: number;
  declare unitPrice: number;
  declare lineTotal: number;
  declare stockAfter: number | null;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;

  declare product?: NonAttribute<Product | null>;
}

SaleItem.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    saleId: { type: DataTypes.INTEGER, allowNull: false },
    productId: { type: DataTypes.INTEGER, allowNull: true },
    productSlug: { type: DataTypes.STRING(160), allowNull: true },
    name: { type: DataTypes.STRING(200), allowNull: false },
    quantity: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
    unitPrice: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return Number(this.getDataValue("unitPrice"));
      },
    },
    lineTotal: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      get() {
        return Number(this.getDataValue("lineTotal"));
      },
    },
    stockAfter: { type: DataTypes.INTEGER, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "sale_items", indexes: [{ fields: ["sale_id"] }] },
);

/* ------------------------------------------------------------------- faqs */

export type FaqScope = "site" | "category" | "product";

export class Faq extends Model<InferAttributes<Faq>, InferCreationAttributes<Faq>> {
  declare id: CreationOptional<number>;
  declare scope: FaqScope;
  /** Category or product id (null for site-wide questions) */
  declare ownerId: number | null;
  declare question: string;
  /** Supports [label](/path) links */
  declare answer: string;
  declare position: CreationOptional<number>;
  declare showOnHome: CreationOptional<boolean>;
  declare active: CreationOptional<boolean>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Faq.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    scope: { type: DataTypes.ENUM("site", "category", "product"), allowNull: false },
    ownerId: { type: DataTypes.INTEGER, allowNull: true },
    question: { type: DataTypes.STRING(300), allowNull: false },
    answer: { type: DataTypes.TEXT, allowNull: false },
    position,
    showOnHome: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    active,
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "faqs", indexes: [{ fields: ["scope", "owner_id", "position"] }] },
);

/* --------------------------------------------------------------- settings */

export class Setting extends Model<InferAttributes<Setting>, InferCreationAttributes<Setting>> {
  declare key: string;
  declare value: Record<string, unknown>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Setting.init(
  {
    key: { type: DataTypes.STRING(60), primaryKey: true },
    value: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: "settings" },
);

/* ----------------------------------------------------------- associations */

const restrict = { onDelete: "RESTRICT", onUpdate: "CASCADE" } as const;
const cascade = { onDelete: "CASCADE", onUpdate: "CASCADE" } as const;
const setNull = { onDelete: "SET NULL", onUpdate: "CASCADE" } as const;

Category.belongsTo(Media, { as: "image", foreignKey: "imageId", ...setNull });
Category.hasMany(Subcategory, { as: "subcategories", foreignKey: "categoryId", ...cascade });
Subcategory.belongsTo(Category, { as: "category", foreignKey: "categoryId" });
Category.hasMany(CategoryBrand, { as: "brandTiles", foreignKey: "categoryId", ...cascade });

Brand.belongsTo(Media, { as: "image", foreignKey: "imageId", ...setNull });
CategoryBrand.belongsTo(Brand, { as: "brand", foreignKey: "brandId", ...cascade });
Brand.hasMany(CategoryBrand, { as: "tiles", foreignKey: "brandId", ...cascade });
CategoryBrand.belongsTo(Media, { as: "image", foreignKey: "imageId", ...setNull });

// A category with products cannot be deleted by accident.
Category.hasMany(Product, { as: "products", foreignKey: "categoryId", ...restrict });
Product.belongsTo(Category, { as: "category", foreignKey: "categoryId", ...restrict });
// Removing a sub-category / brand keeps the product, just unassigned.
Product.belongsTo(Subcategory, { as: "subcategory", foreignKey: "subcategoryId", ...setNull });
Subcategory.hasMany(Product, { as: "products", foreignKey: "subcategoryId", ...setNull });
Product.belongsTo(Brand, { as: "brand", foreignKey: "brandId", ...setNull });
Brand.hasMany(Product, { as: "products", foreignKey: "brandId", ...setNull });

Product.hasMany(ProductImage, { as: "images", foreignKey: "productId", ...cascade });
ProductImage.belongsTo(Media, { as: "media", foreignKey: "mediaId", ...restrict });
Media.hasMany(ProductImage, { as: "productImages", foreignKey: "mediaId", ...restrict });
Product.hasMany(ProductSpec, { as: "specs", foreignKey: "productId", ...cascade });

PosDevice.hasMany(Sale, { as: "sales", foreignKey: "posDeviceId", ...restrict });
Sale.belongsTo(PosDevice, { as: "device", foreignKey: "posDeviceId", ...restrict });
PosCustomer.hasMany(Sale, { as: "sales", foreignKey: "customerId", ...setNull });
Sale.belongsTo(PosCustomer, { as: "customer", foreignKey: "customerId", ...setNull });
Sale.hasMany(SaleItem, { as: "items", foreignKey: "saleId", ...cascade });
SaleItem.belongsTo(Sale, { as: "sale", foreignKey: "saleId", ...cascade });
Sale.hasMany(SalePayment, { as: "payments", foreignKey: "saleId", ...cascade });
SalePayment.belongsTo(Sale, { as: "sale", foreignKey: "saleId", ...cascade });
Product.hasMany(SaleItem, { as: "saleItems", foreignKey: "productId", ...setNull });
SaleItem.belongsTo(Product, { as: "product", foreignKey: "productId", ...setNull });

export { sequelize };
