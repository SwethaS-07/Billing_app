import type { Sequelize } from "sequelize";

/**
 * Baseline schema: creates every table from the model definitions (FKs, indexes, enums).
 * Later schema changes must be added as new, hand-written migrations — never edit this one.
 */
export async function up(sequelize: Sequelize) {
  await sequelize.sync();
}

export async function down(sequelize: Sequelize) {
  const qi = sequelize.getQueryInterface();
  for (const table of [
    "page_sections",
    "pages",
    "faqs",
    "product_specs",
    "product_images",
    "products",
    "category_brands",
    "brands",
    "subcategories",
    "categories",
    "settings",
    "media",
    "users",
  ]) {
    await qi.dropTable(table, { cascade: true });
  }
  for (const type of ["enum_users_role", "enum_faqs_scope"]) {
    await sequelize.query(`DROP TYPE IF EXISTS "${type}"`);
  }
}
