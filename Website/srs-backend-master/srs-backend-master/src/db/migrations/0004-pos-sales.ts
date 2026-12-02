import { DataTypes, type Sequelize } from "sequelize";

export async function up(sequelize: Sequelize) {
  const queryInterface = sequelize.getQueryInterface();
  const tables = new Set(await queryInterface.showAllTables());

  if (!tables.has("pos_devices")) {
    await queryInterface.createTable("pos_devices", {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      name: { type: DataTypes.STRING(120), allowNull: false },
      token_hash: { type: DataTypes.STRING(64), allowNull: false, unique: true },
      active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      last_used_at: { type: DataTypes.DATE, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
  }

  if (!tables.has("sales")) {
    await queryInterface.createTable("sales", {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      bill_id: { type: DataTypes.UUID, allowNull: false, unique: true },
      request_hash: { type: DataTypes.STRING(64), allowNull: false },
      pos_device_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: "pos_devices", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      payment_method: { type: DataTypes.STRING(20), allowNull: false },
      total: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      amount_paid: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      pending_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
  }

  if (!tables.has("sale_items")) {
    await queryInterface.createTable("sale_items", {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      sale_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: "sales", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        references: { model: "products", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      product_slug: { type: DataTypes.STRING(160), allowNull: true },
      name: { type: DataTypes.STRING(200), allowNull: false },
      quantity: { type: DataTypes.INTEGER, allowNull: false },
      unit_price: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      line_total: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      stock_after: { type: DataTypes.INTEGER, allowNull: true },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
  }

  if (!tables.has("sale_items")) {
    await queryInterface.addIndex("sale_items", ["sale_id"], { name: "sale_items_sale_id" });
  }
}

export async function down(sequelize: Sequelize) {
  const queryInterface = sequelize.getQueryInterface();
  await queryInterface.dropTable("sale_items");
  await queryInterface.dropTable("sales");
  await queryInterface.dropTable("pos_devices");
}
