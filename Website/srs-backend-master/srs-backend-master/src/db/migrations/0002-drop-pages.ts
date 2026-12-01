import type { Sequelize } from "sequelize";

/**
 * The page builder (pages + page_sections) was removed: the website's home and info pages are fixed in code.
 * Databases created before this migration still have the tables; fresh databases never get them.
 */
export async function up(sequelize: Sequelize) {
  await sequelize.query('DROP TABLE IF EXISTS "page_sections", "pages" CASCADE');
}

/** Not reversible: the removed feature's data is not restored. */
export async function down() {
  /* intentionally empty */
}
