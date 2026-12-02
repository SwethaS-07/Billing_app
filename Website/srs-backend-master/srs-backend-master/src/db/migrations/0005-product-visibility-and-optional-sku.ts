import { DataTypes, QueryTypes, type Sequelize } from "sequelize";

export async function up(sequelize: Sequelize) {
  const queryInterface = sequelize.getQueryInterface();
  const columns = await queryInterface.describeTable("products");

  await sequelize.transaction(async (transaction) => {
    if (!columns.show_on_website) {
      await queryInterface.addColumn(
        "products",
        "show_on_website",
        { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        { transaction },
      );
      await sequelize.query(
        'UPDATE "products" SET "show_on_website" = "active"',
        { transaction },
      );
    }

    if (!columns.show_in_app) {
      await queryInterface.addColumn(
        "products",
        "show_in_app",
        { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
        { transaction },
      );
      await sequelize.query(
        'UPDATE "products" SET "show_in_app" = "active"',
        { transaction },
      );
    }

    if (!columns.sku) {
      throw new Error('Cannot make "products"."sku" nullable: column is missing.');
    }
    if (columns.sku.allowNull === false) {
      await queryInterface.changeColumn(
        "products",
        "sku",
        { type: DataTypes.STRING(64), allowNull: true },
        { transaction },
      );
    }
  });
}

export async function down(sequelize: Sequelize) {
  const queryInterface = sequelize.getQueryInterface();
  const rows = await sequelize.query<{ count: string }>(
    'SELECT COUNT(*)::text AS "count" FROM "products" WHERE "sku" IS NULL',
    { type: QueryTypes.SELECT },
  );
  if (Number(rows[0]?.count ?? 0) > 0) {
    throw new Error(
      'Cannot restore the required SKU constraint while products have no SKU.',
    );
  }

  await sequelize.transaction(async (transaction) => {
    await queryInterface.changeColumn(
      "products",
      "sku",
      { type: DataTypes.STRING(64), allowNull: false },
      { transaction },
    );
    await queryInterface.removeColumn("products", "show_on_website", {
      transaction,
    });
    await queryInterface.removeColumn("products", "show_in_app", {
      transaction,
    });
  });
}
