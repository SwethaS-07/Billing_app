import { DataTypes, type Sequelize } from "sequelize";

export async function up(sequelize: Sequelize) {
  const queryInterface = sequelize.getQueryInterface();
  const columns = await queryInterface.describeTable("products");
  await sequelize.transaction(async (transaction) => {
    if (!columns.stock) {
      await queryInterface.addColumn(
        "products",
        "stock",
        {
          type: DataTypes.INTEGER,
          allowNull: false,
          defaultValue: 0,
        },
        { transaction },
      );
    }
    await sequelize.query(
      'ALTER TABLE "products" ADD CONSTRAINT "products_stock_nonnegative" CHECK ("stock" >= 0)',
      { transaction },
    );
  });
}

export async function down(sequelize: Sequelize) {
  await sequelize.query(
    'ALTER TABLE "products" DROP CONSTRAINT IF EXISTS "products_stock_nonnegative"',
  );
  await sequelize.getQueryInterface().removeColumn("products", "stock");
}
