import { query, queryOne } from '../config/database.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { success } from '../utils/response.js'

const num = (value) => Number(value || 0)

export const summary = asyncHandler(async (req, res) => {
  const row = await queryOne(`
    SELECT
      COUNT(*) AS total_products,
      SUM(status = 'active') AS active_products,
      SUM(status = 'inactive') AS inactive_products,
      SUM(is_featured = 1) AS featured_products,
      SUM(show_on_website = 1 AND status = 'active') AS website_listings,
      SUM(show_in_flutter_pos = 1 AND status = 'active') AS pos_listings,
      SUM(stock_type = 'dropshipping') AS dropshipping_products,
      SUM(stock_type = 'physical') AS physical_products,
      SUM(
        stock_type = 'physical' AND i.available_stock > 0
        AND i.available_stock <= i.reorder_level
      ) AS low_stock,
      SUM(stock_type = 'physical' AND i.available_stock = 0) AS out_of_stock,
      COALESCE(SUM(
        CASE WHEN p.stock_type = 'physical' THEN i.available_stock * p.purchase_cost ELSE 0 END
      ), 0) AS stock_value,
      (SELECT COUNT(*) FROM categories WHERE is_active = 1) AS active_categories
    FROM products p
    LEFT JOIN inventory i ON i.product_id = p.id
    WHERE p.deleted_at IS NULL
  `)

  return success(res, {
    totalProducts: num(row.total_products),
    activeProducts: num(row.active_products),
    inactiveProducts: num(row.inactive_products),
    featuredProducts: num(row.featured_products),
    websiteListings: num(row.website_listings),
    posListings: num(row.pos_listings),
    dropshippingProducts: num(row.dropshipping_products),
    physicalProducts: num(row.physical_products),
    lowStock: num(row.low_stock),
    outOfStock: num(row.out_of_stock),
    totalStockValue: num(row.stock_value),
    activeCategories: num(row.active_categories),
  })
})

export const inventoryStats = asyncHandler(async (req, res) => {
  const [byCategory, byType, byMonth] = await Promise.all([
    query(`
      SELECT COALESCE(c.name, 'Uncategorised') AS name,
             COUNT(*) AS products,
             COALESCE(SUM(i.available_stock), 0) AS stock,
             COALESCE(SUM(CASE WHEN p.stock_type = 'physical' THEN i.available_stock * p.purchase_cost ELSE 0 END), 0) AS value
      FROM products p
      LEFT JOIN categories c ON c.id = p.category_id
      LEFT JOIN inventory i ON i.product_id = p.id
      WHERE p.deleted_at IS NULL
      GROUP BY COALESCE(c.name, 'Uncategorised')
      ORDER BY products DESC
      LIMIT 10
    `),
    query(`
      SELECT stock_type AS type, COUNT(*) AS products,
             COALESCE(SUM(i.available_stock), 0) AS stock
      FROM products p LEFT JOIN inventory i ON i.product_id = p.id
      WHERE p.deleted_at IS NULL GROUP BY stock_type
    `),
    query(`
      SELECT DATE_FORMAT(created_at, '%Y-%m') AS month, COUNT(*) AS products
      FROM products WHERE deleted_at IS NULL AND created_at >= DATE_SUB(NOW(), INTERVAL 6 MONTH)
      GROUP BY DATE_FORMAT(created_at, '%Y-%m') ORDER BY month
    `),
  ])

  return success(res, {
    byCategory: byCategory.map((r) => ({ name: r.name, products: num(r.products), stock: num(r.stock), value: num(r.value) })),
    byType: byType.map((r) => ({ type: r.type, products: num(r.products), stock: num(r.stock) })),
    byMonth: byMonth.map((r) => ({ month: r.month, products: num(r.products) })),
  })
})

export const recentActivity = asyncHandler(async (req, res) => {
  const [recentProducts, lowStock, outOfStock, transactions] = await Promise.all([
    query(`
      SELECT p.id, p.product_name, p.sku, p.updated_at, p.status,
             (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order LIMIT 1) AS image_url
      FROM products p WHERE p.deleted_at IS NULL ORDER BY p.updated_at DESC LIMIT 8
    `),
    query(`
      SELECT p.id, p.product_name, p.sku, i.available_stock, i.reorder_level,
             (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order LIMIT 1) AS image_url
      FROM products p JOIN inventory i ON i.product_id = p.id
      WHERE p.deleted_at IS NULL AND p.stock_type = 'physical'
        AND i.available_stock > 0 AND i.available_stock <= i.reorder_level
      ORDER BY i.available_stock ASC LIMIT 8
    `),
    query(`
      SELECT p.id, p.product_name, p.sku, i.available_stock,
             (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order LIMIT 1) AS image_url
      FROM products p JOIN inventory i ON i.product_id = p.id
      WHERE p.deleted_at IS NULL AND p.stock_type = 'physical' AND i.available_stock = 0
      ORDER BY p.updated_at DESC LIMIT 8
    `),
    query(`
      SELECT t.id, t.reason, t.quantity_changed, t.previous_stock, t.updated_stock, t.created_at,
             p.product_name, p.sku, a.name AS admin_name
      FROM inventory_transactions t
      JOIN products p ON p.id = t.product_id
      LEFT JOIN admins a ON a.id = t.updated_by
      ORDER BY t.created_at DESC LIMIT 10
    `),
  ])

  return success(res, {
    recentProducts,
    lowStock,
    outOfStock,
    transactions,
  })
})
