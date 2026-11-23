import { query, queryOne, getConnection } from '../config/database.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { badRequest, notFound } from '../utils/errors.js'
import { success, paginated } from '../utils/response.js'

const num = (value) => Number(value || 0)
const bool = (value) => Boolean(Number(value || 0))

const INVENTORY_SELECT = `
  SELECT i.id, i.product_id, i.available_stock, i.reorder_level, i.store_location_id,
         i.updated_at, p.product_name, p.sku, p.stock_type, p.status, p.purchase_cost,
         p.show_on_website, p.show_in_flutter_pos, c.name AS category_name,
         sl.name AS store_location_name,
         (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id
            ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) AS image_url
  FROM inventory i
  JOIN products p ON p.id = i.product_id
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN store_locations sl ON sl.id = i.store_location_id
  WHERE p.deleted_at IS NULL
`

function serialize(row) {
  const stock = num(row.available_stock)
  const reorder = num(row.reorder_level)
  const purchaseCost = num(row.purchase_cost)
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    sku: row.sku,
    categoryName: row.category_name || null,
    stockType: row.stock_type,
    imageUrl: row.image_url || null,
    availableStock: stock,
    reorderLevel: reorder,
    storeLocationId: row.store_location_id,
    storeLocationName: row.store_location_name || null,
    inventoryValue: Number((stock * purchaseCost).toFixed(2)),
    stockStatus: row.stock_type === 'dropshipping' ? 'supplier' : stock === 0 ? 'out' : stock <= reorder ? 'low' : 'in',
    status: row.status,
    showOnWebsite: bool(row.show_on_website),
    showInFlutterPos: bool(row.show_in_flutter_pos),
    updatedAt: row.updated_at,
  }
}

function filters(req, forcedStatus) {
  const conditions = []
  const params = {}
  const { search, category_id, stock_type, status, page = 1, perPage = 10 } = req.query

  if (forcedStatus === 'low') conditions.push("p.stock_type = 'physical' AND i.available_stock > 0 AND i.available_stock <= i.reorder_level")
  else if (forcedStatus === 'out') conditions.push("p.stock_type = 'physical' AND i.available_stock = 0")
  if (search) {
    conditions.push('(p.product_name LIKE :search OR p.sku LIKE :search)')
    params.search = `%${search}%`
  }
  if (category_id) {
    conditions.push('p.category_id = :category_id')
    params.category_id = category_id
  }
  if (stock_type) {
    conditions.push('p.stock_type = :stock_type')
    params.stock_type = stock_type
  }
  if (status) {
    conditions.push('p.status = :status')
    params.status = status
  }
  return {
    where: conditions.length ? ` AND ${conditions.join(' AND ')}` : '',
    params,
    page: Math.max(1, Number(page) || 1),
    perPage: Math.min(Math.max(1, Number(perPage) || 10), 100),
  }
}

async function listWithFilter(req, res, forcedStatus) {
  const { where, params, page, perPage } = filters(req, forcedStatus)
  const offset = (page - 1) * perPage
  const [rows, countRow, totals] = await Promise.all([
    query(`${INVENTORY_SELECT} ${where} ORDER BY i.available_stock ASC, p.product_name ASC LIMIT ${perPage} OFFSET ${offset}`, params),
    queryOne(`SELECT COUNT(*) AS total FROM inventory i JOIN products p ON p.id = i.product_id WHERE p.deleted_at IS NULL ${where}`, params),
    queryOne(`
      SELECT COALESCE(SUM(i.available_stock * p.purchase_cost), 0) AS value,
             COALESCE(SUM(i.available_stock), 0) AS units
      FROM inventory i JOIN products p ON p.id = i.product_id
      WHERE p.deleted_at IS NULL AND p.stock_type = 'physical' ${where}
    `, params),
  ])
  return paginated(res, rows.map(serialize), {
    page, perPage, total: countRow.total,
  })
}

export const list = asyncHandler(async (req, res) => listWithFilter(req, res, null))
export const lowStock = asyncHandler(async (req, res) => listWithFilter(req, res, 'low'))
export const outOfStock = asyncHandler(async (req, res) => listWithFilter(req, res, 'out'))

export const getById = asyncHandler(async (req, res) => {
  const row = await queryOne(`${INVENTORY_SELECT} AND i.id = :id`, { id: req.params.id })
  if (!row) throw notFound('Inventory record not found')
  return success(res, serialize(row))
})

export const history = asyncHandler(async (req, res) => {
  const record = await queryOne('SELECT id FROM inventory WHERE id = :id', { id: req.params.id })
  if (!record) throw notFound('Inventory record not found')
  const rows = await query(`
    SELECT t.*, a.name AS admin_name FROM inventory_transactions t
    LEFT JOIN admins a ON a.id = t.updated_by
    WHERE t.inventory_id = :id ORDER BY t.created_at DESC, t.id DESC
  `, { id: req.params.id })
  return success(res, rows.map((row) => ({
    id: row.id,
    previousStock: row.previous_stock,
    updatedStock: row.updated_stock,
    quantityChanged: row.quantity_changed,
    adjustmentType: row.adjustment_type,
    reason: row.reason,
    updatedBy: row.admin_name || 'Unknown',
    createdAt: row.created_at,
  })))
})

export const adjust = asyncHandler(async (req, res) => {
  const b = req.body
  const connection = await getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.execute(`
      SELECT i.*, p.stock_type, p.product_name FROM inventory i
      JOIN products p ON p.id = i.product_id
      WHERE i.id = :id AND p.deleted_at IS NULL FOR UPDATE
    `, { id: req.params.id })

    if (!rows.length) throw notFound('Inventory record not found')
    const record = rows[0]
    if (record.stock_type === 'dropshipping') {
      throw badRequest('Dropshipping stock is supplier-managed and cannot be adjusted in physical inventory')
    }

    const previousStock = Number(record.available_stock)
    let newStock
    let adjustmentType
    if (b.available_stock !== undefined) {
      newStock = Number(b.available_stock)
      adjustmentType = 'set'
    } else {
      newStock = previousStock + Number(b.quantity)
      adjustmentType = Number(b.quantity) >= 0 ? 'increase' : 'decrease'
    }
    if (!Number.isInteger(newStock) || newStock < 0) throw badRequest('Resulting stock cannot be negative')

    await connection.execute('UPDATE inventory SET available_stock = :stock WHERE id = :id', { stock: newStock, id: record.id })
    await connection.execute(
      `INSERT INTO inventory_transactions
        (inventory_id, product_id, previous_stock, updated_stock, quantity_changed, adjustment_type, reason, updated_by)
       VALUES (:inventory_id, :product_id, :previous, :updated, :changed, :type, :reason, :updated_by)`,
      {
        inventory_id: record.id,
        product_id: record.product_id,
        previous: previousStock,
        updated: newStock,
        changed: newStock - previousStock,
        type: adjustmentType,
        reason: b.reason.trim(),
        updated_by: req.user.id,
      },
    )
    await connection.commit()
    return success(res, {
      inventoryId: record.id,
      previousStock,
      availableStock: newStock,
      quantityChanged: newStock - previousStock,
    }, 'Stock updated and history recorded')
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
})
