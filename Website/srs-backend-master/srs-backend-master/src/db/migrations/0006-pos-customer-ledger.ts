import { DataTypes, QueryTypes, type Sequelize } from "sequelize";

export async function up(sequelize: Sequelize) {
  const queryInterface = sequelize.getQueryInterface();
  const tables = new Set(await queryInterface.showAllTables());

  if (!tables.has("pos_customers")) {
    await queryInterface.createTable("pos_customers", {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      name: { type: DataTypes.STRING(200), allowNull: false },
      phone: { type: DataTypes.STRING(40), allowNull: false },
      phone_normalized: { type: DataTypes.STRING(15), allowNull: false, unique: true },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
  }

  const saleColumns = await queryInterface.describeTable("sales");
  if (!saleColumns.customer_id) {
    await queryInterface.addColumn("sales", "customer_id", {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "pos_customers", key: "id" },
      onUpdate: "CASCADE",
      onDelete: "SET NULL",
    });
    await queryInterface.addIndex("sales", ["customer_id"], {
      name: "sales_customer_id",
    });
  }
  if (!saleColumns.ledgered) {
    await queryInterface.addColumn("sales", "ledgered", {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    });
  }

  if (!tables.has("sale_payments")) {
    await queryInterface.createTable("sale_payments", {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      sale_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        references: { model: "sales", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      idempotency_key: { type: DataTypes.STRING(80), allowNull: false, unique: true },
      amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      payment_method: { type: DataTypes.STRING(20), allowNull: true },
      paid_at: { type: DataTypes.DATE, allowNull: false },
      created_at: { type: DataTypes.DATE, allowNull: false },
      updated_at: { type: DataTypes.DATE, allowNull: false },
    });
    await queryInterface.addIndex("sale_payments", ["sale_id"], {
      name: "sale_payments_sale_id",
    });
  }
}

export async function down(sequelize: Sequelize) {
  const queryInterface = sequelize.getQueryInterface();
  const tables = new Set(await queryInterface.showAllTables());
  const saleColumns = await queryInterface.describeTable("sales");

  if (saleColumns.ledgered || saleColumns.customer_id) {
    const saleRows = await sequelize.query<{ count: string }>(
      'SELECT COUNT(*)::text AS "count" FROM "sales" WHERE "ledgered" = TRUE OR "customer_id" IS NOT NULL',
      { type: QueryTypes.SELECT },
    );
    if (Number(saleRows[0]?.count ?? 0) > 0) {
      throw new Error("Cannot drop POS ledger fields while linked sales exist.");
    }
  }

  if (tables.has("pos_customers")) {
    const customerRows = await sequelize.query<{ count: string }>(
      'SELECT COUNT(*)::text AS "count" FROM "pos_customers"',
      { type: QueryTypes.SELECT },
    );
    if (Number(customerRows[0]?.count ?? 0) > 0) {
      throw new Error("Cannot drop POS customers while customer records exist.");
    }
  }

  if (tables.has("sale_payments")) {
    const paymentRows = await sequelize.query<{ count: string }>(
      'SELECT COUNT(*)::text AS "count" FROM "sale_payments"',
      { type: QueryTypes.SELECT },
    );
    if (Number(paymentRows[0]?.count ?? 0) > 0) {
      throw new Error("Cannot drop POS payment history while payment records exist.");
    }
    await queryInterface.dropTable("sale_payments");
  }

  if (saleColumns.customer_id) {
    await queryInterface.removeColumn("sales", "customer_id");
  }
  if (saleColumns.ledgered) {
    await queryInterface.removeColumn("sales", "ledgered");
  }
  if (tables.has("pos_customers")) {
    await queryInterface.dropTable("pos_customers");
  }
}
