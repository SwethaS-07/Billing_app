import { parse } from 'csv-parse/sync'
import { query, queryOne, getConnection } from '../config/database.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { badRequest } from '../utils/errors.js'
import { parseBoolean, parseIntegerOrNull, parseNumberOrNull, slugify } from '../utils/files.js'
import { success } from '../utils/response.js'

const HEADERS = [
  'product_name', 'sku', 'barcode', 'category', 'brand', 'unit', 'weight',
  'selling_price', 'mrp', 'purchase_cost', 'gst_percentage', 'stock_type',
  'available_stock', 'reorder_level', 'store_location', 'supplier_name',
  'supplier_sku', 'supplier_cost', 'delivery_lead_time', 'show_on_website',
  'show_in_flutter_pos', 'status', 'description',
]

export const template = asyncHandler(async (req, res) => {
  const csv = [
    HEADERS.join(','),
    'Basmati Rice 1kg,SAMPLE-RICE-1,8900000000011,Rice & Grains,Example Brand,kg,1,120,150,95,5,physical,50,10,Main Store — Aisle 1,,,,,true,true,active,Sample product',
    'Wireless Mouse,SAMPLE-MOUSE-1,,Accessories,Example Brand,piece,1,399,599,280,18,dropshipping,0,0,,Example Supplier,SUP-99,290,5,true,false,active,Supplier fulfilled product',
  ].join('\r\n')
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': 'attachment; filename="arunijone-products-template.csv"',
  })
  return res.send(`\uFEFF${csv}`)
})

function normalizeRow(raw) {
  const row = {}
  for (const key of HEADERS) row[key] = String(raw[key] ?? '').trim()
  return row
}

async function validateRows(rows) {
  const categories = await query('SELECT id, name FROM categories')
  const locations = await query('SELECT id, name FROM store_locations')
  const categoryMap = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]))
  const locationMap = new Map(locations.map((l) => [l.name.toLowerCase(), l.id]))
  const seenSkus = new Map()
  const seenBarcodes = new Map()
  const skuRows = await query('SELECT sku FROM products WHERE deleted_at IS NULL')
  const barcodeRows = await query('SELECT barcode FROM products WHERE deleted_at IS NULL AND barcode IS NOT NULL')
  const knownSkus = new Set(skuRows.map((r) => r.sku.toLowerCase()))
  const knownBarcodes = new Set(barcodeRows.map((r) => r.barcode.toLowerCase()))

  return rows.map((raw, index) => {
    const row = normalizeRow(raw)
    const errors = []
    const require = (field, label) => {
      if (!row[field]) errors.push(`${label || field} is required`)
    }
    require('product_name', 'Product name')
    require('sku', 'SKU')
    require('selling_price', 'Selling price')
    require('mrp', 'MRP')

    const selling = parseNumberOrNull(row.selling_price)
    const mrp = parseNumberOrNull(row.mrp)
    const cost = row.purchase_cost ? parseNumberOrNull(row.purchase_cost) : 0
    const gst = row.gst_percentage ? parseNumberOrNull(row.gst_percentage) : 0
    if (selling === null || selling < 0) errors.push('Selling price must be a positive number')
    if (mrp === null || mrp < 0) errors.push('MRP must be a positive number')
    if (selling !== null && mrp !== null && mrp < selling) errors.push('MRP cannot be lower than selling price')
    if (cost === null || cost < 0) errors.push('Purchase cost must be a positive number')
    if (gst === null || gst < 0 || gst > 100) errors.push('GST must be between 0 and 100')

    const stockType = (row.stock_type || 'physical').toLowerCase()
    if (!['physical', 'dropshipping'].includes(stockType)) errors.push('Stock type must be physical or dropshipping')
    const available = row.available_stock ? parseIntegerOrNull(row.available_stock) : 0
    const reorder = row.reorder_level ? parseIntegerOrNull(row.reorder_level) : 0
    if (available === null || available < 0) errors.push('Available stock must be 0 or more')
    if (reorder === null || reorder < 0) errors.push('Reorder level must be 0 or more')

    const skuKey = row.sku.toLowerCase()
    if (seenSkus.has(skuKey) || knownSkus.has(skuKey)) errors.push('Duplicate SKU')
    seenSkus.set(skuKey, index + 1)
    if (row.barcode) {
      const barcodeKey = row.barcode.toLowerCase()
      if (seenBarcodes.has(barcodeKey) || knownBarcodes.has(barcodeKey)) errors.push('Duplicate barcode')
      seenBarcodes.set(barcodeKey, index + 1)
    }

    const categoryId = categoryMap.get(row.category.toLowerCase()) || null
    if (row.category && !categoryId) errors.push(`Unknown category "${row.category}"`)
    const storeLocationId = locationMap.get(row.store_location.toLowerCase()) || null
    if (row.store_location && !storeLocationId) errors.push(`Unknown store location "${row.store_location}"`)
    if (stockType === 'dropshipping' && !row.supplier_name) errors.push('Supplier name is required for dropshipping')

    return {
      row: index + 2, // +2 for header line and 1-based numbering
      values: row,
      errors,
      categoryId,
      storeLocationId,
      parsed: {
        selling, mrp, cost, gst, stockType, available, reorder,
      },
    }
  })
}

async function commitRows(validRows, adminId) {
  const connection = await getConnection()
  let created = 0
  try {
    await connection.beginTransaction()
    for (const item of validRows) {
      const v = item.values
      const p = item.parsed
      let supplierId = null
      if (p.stockType === 'dropshipping' && v.supplier_name) {
        const [found] = await connection.execute('SELECT id FROM suppliers WHERE supplier_name = :name LIMIT 1', { name: v.supplier_name })
        if (found.length) supplierId = found[0].id
        else {
          const [inserted] = await connection.execute('INSERT INTO suppliers (supplier_name) VALUES (:name)', { name: v.supplier_name })
          supplierId = inserted.insertId
        }
      }
      let slug = `${slugify(v.product_name) || 'product'}-${slugify(v.sku) || created}`.slice(0, 220)
      const [slugRows] = await connection.execute('SELECT id FROM products WHERE slug = :slug', { slug })
      if (slugRows.length) slug = `${slug.slice(0, 205)}-${Date.now()}-${created}`

      const [result] = await connection.execute(
        `INSERT INTO products (
          product_name, slug, description, sku, barcode, category_id, brand, weight, unit,
          selling_price, mrp, purchase_cost, gst_percentage, stock_type,
          supplier_id, supplier_sku, supplier_cost, delivery_lead_time, supplier_managed_stock,
          show_on_website, show_in_flutter_pos, status, created_by, updated_by
        ) VALUES (
          :product_name, :slug, :description, :sku, :barcode, :category_id, :brand, :weight, :unit,
          :selling_price, :mrp, :purchase_cost, :gst_percentage, :stock_type,
          :supplier_id, :supplier_sku, :supplier_cost, :delivery_lead_time, :supplier_managed_stock,
          :show_on_website, :show_in_flutter_pos, :status, :created_by, :updated_by
        )`,
        {
          product_name: v.product_name,
          slug,
          description: v.description || null,
          sku: v.sku,
          barcode: v.barcode || null,
          category_id: item.categoryId,
          brand: v.brand || null,
          weight: parseNumberOrNull(v.weight),
          unit: v.unit || 'piece',
          selling_price: p.selling,
          mrp: p.mrp,
          purchase_cost: p.cost,
          gst_percentage: p.gst,
          stock_type: p.stockType,
          supplier_id: supplierId,
          supplier_sku: v.supplier_sku || null,
          supplier_cost: parseNumberOrNull(v.supplier_cost),
          delivery_lead_time: parseIntegerOrNull(v.delivery_lead_time),
          supplier_managed_stock: p.stockType === 'dropshipping' ? 1 : 0,
          show_on_website: parseBoolean(v.show_on_website) ? 1 : 0,
          show_in_flutter_pos: parseBoolean(v.show_in_flutter_pos) ? 1 : 0,
          status: v.status || 'active',
          created_by: adminId,
          updated_by: adminId,
        },
      )
      const productId = result.insertId
      const [inv] = await connection.execute(
        'INSERT INTO inventory (product_id, available_stock, reorder_level, store_location_id) VALUES (:product_id, :stock, :reorder, :location)',
        {
          product_id: productId,
          stock: p.stockType === 'physical' ? p.available : 0,
          reorder: p.stockType === 'physical' ? p.reorder : 0,
          location: p.stockType === 'physical' ? item.storeLocationId : null,
        },
      )
      if (p.stockType === 'physical' && p.available > 0) {
        await connection.execute(
          `INSERT INTO inventory_transactions
            (inventory_id, product_id, previous_stock, updated_stock, quantity_changed, adjustment_type, reason, updated_by)
           VALUES (:inventory_id, :product_id, 0, :stock, :stock, 'increase', :reason, :admin)`,
          { inventory_id: inv.insertId, product_id: productId, stock: p.available, reason: 'Opening stock from CSV import', admin: adminId },
        )
      }
      created++
    }
    await connection.commit()
    return created
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}

export const importProducts = asyncHandler(async (req, res) => {
  if (!req.file) throw badRequest('Select a CSV file to import')

  let rows
  try {
    rows = parse(req.file.buffer, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
      relax_column_count: true,
    })
  } catch (error) {
    throw badRequest(`Could not read CSV file: ${error.message}`)
  }
  if (!rows.length) throw badRequest('The CSV file contains no product rows')
  if (rows.length > 2000) throw badRequest('A maximum of 2000 rows can be imported at a time')

  const checked = await validateRows(rows)
  const valid = checked.filter((item) => item.errors.length === 0)
  const invalid = checked.filter((item) => item.errors.length > 0)

  if (String(req.body.confirm).toLowerCase() !== 'true') {
    return success(res, {
      total: checked.length,
      validCount: valid.length,
      errorCount: invalid.length,
      rows: checked.map((item) => ({ row: item.row, sku: item.values.sku, productName: item.values.product_name, errors: item.errors })),
    }, 'Preview generated. Review before confirming the import.')
  }
  if (invalid.length) throw badRequest('Fix validation errors before importing', invalid.map((item) => ({ row: item.row, errors: item.errors })))

  const created = await commitRows(valid, req.user.id)
  return success(res, { created }, `${created} product${created === 1 ? '' : 's'} imported successfully`)
})
