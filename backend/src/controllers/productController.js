import { query, queryOne, getConnection } from '../config/database.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { badRequest, conflict, notFound } from '../utils/errors.js'
import {
  parseBoolean, parseIntegerOrNull, parseJsonArray, parseNumberOrNull,
  removeImage, saveImages, slugify,
} from '../utils/files.js'
import { success, paginated } from '../utils/response.js'

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name, sc.name AS subcategory_name,
         s.supplier_name, sl.name AS store_location_name,
         i.available_stock, i.reorder_level, i.store_location_id, i.updated_at AS inventory_updated_at,
         (SELECT image_url FROM product_images pi WHERE pi.product_id = p.id
            ORDER BY pi.is_primary DESC, pi.sort_order ASC, pi.id ASC LIMIT 1) AS image_url,
         (SELECT COUNT(*) FROM product_images pi WHERE pi.product_id = p.id) AS image_count
  FROM products p
  LEFT JOIN categories c ON c.id = p.category_id
  LEFT JOIN categories sc ON sc.id = p.subcategory_id
  LEFT JOIN suppliers s ON s.id = p.supplier_id
  LEFT JOIN inventory i ON i.product_id = p.id
  LEFT JOIN store_locations sl ON sl.id = i.store_location_id
`

const num = (value) => (value === null || value === undefined ? 0 : Number(value))
const bool = (value) => Boolean(Number(value || 0))

export function serializeProduct(row, images = null) {
  const selling = num(row.selling_price)
  const mrp = num(row.mrp)
  const cost = num(row.purchase_cost)
  const stock = num(row.available_stock)
  const reorder = num(row.reorder_level)
  const margin = selling - cost
  const discount = mrp - selling

  return {
    id: row.id,
    productName: row.product_name,
    slug: row.slug,
    description: row.description,
    sku: row.sku,
    barcode: row.barcode,
    categoryId: row.category_id,
    categoryName: row.category_name || null,
    subcategoryId: row.subcategory_id,
    subcategoryName: row.subcategory_name || null,
    brand: row.brand,
    weight: row.weight === null ? null : num(row.weight),
    unit: row.unit,
    sellingPrice: selling,
    mrp,
    purchaseCost: cost,
    gstPercentage: num(row.gst_percentage),
    gstIncluded: bool(row.gst_included),
    grossMargin: Number(margin.toFixed(2)),
    grossMarginPercentage: selling > 0 ? Number(((margin / selling) * 100).toFixed(2)) : 0,
    discountAmount: Number(discount.toFixed(2)),
    discountPercentage: mrp > 0 ? Number(((discount / mrp) * 100).toFixed(2)) : 0,
    stockType: row.stock_type,
    availableStock: stock,
    reorderLevel: reorder,
    storeLocationId: row.store_location_id,
    storeLocationName: row.store_location_name || null,
    supplierId: row.supplier_id,
    supplierName: row.supplier_name || null,
    supplierSku: row.supplier_sku,
    supplierCost: row.supplier_cost === null ? null : num(row.supplier_cost),
    deliveryLeadTime: row.delivery_lead_time,
    supplierManagedStock: bool(row.supplier_managed_stock),
    stockStatus: row.stock_type === 'dropshipping' ? 'supplier' : stock === 0 ? 'out' : stock <= reorder ? 'low' : 'in',
    showOnWebsite: bool(row.show_on_website),
    showInFlutterPos: bool(row.show_in_flutter_pos),
    isFeatured: bool(row.is_featured),
    status: row.status,
    imageUrl: row.image_url || null,
    imageCount: num(row.image_count),
    images: images || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

async function uniqueSlug(connection, name, sku, excludeId = null) {
  const base = `${slugify(name) || 'product'}-${slugify(sku) || Date.now()}`.slice(0, 220)
  let slug = base
  let suffix = 2
  while (true) {
    const [rows] = await connection.execute(
      'SELECT id FROM products WHERE slug = :slug AND id <> :excludeId',
      { slug, excludeId: excludeId || 0 },
    )
    if (!rows.length) return slug
    slug = `${base.slice(0, 210)}-${suffix++}`
  }
}

async function ensureSupplier(connection, body) {
  if (body.supplier_id) return Number(body.supplier_id)
  if (!body.supplier_name) return null
  const name = String(body.supplier_name).trim()
  const [found] = await connection.execute('SELECT id FROM suppliers WHERE supplier_name = :name LIMIT 1', { name })
  if (found.length) return found[0].id
  const [result] = await connection.execute('INSERT INTO suppliers (supplier_name) VALUES (:name)', { name })
  return result.insertId
}

async function checkDuplicates(connection, sku, barcode, excludeId = null) {
  const [skuRows] = await connection.execute(
    'SELECT id FROM products WHERE sku = :sku AND id <> :excludeId AND deleted_at IS NULL',
    { sku, excludeId: excludeId || 0 },
  )
  if (skuRows.length) throw conflict(`SKU "${sku}" is already used by another product`, 'DUPLICATE_SKU')
  if (barcode) {
    const [barcodeRows] = await connection.execute(
      'SELECT id FROM products WHERE barcode = :barcode AND id <> :excludeId AND deleted_at IS NULL',
      { barcode, excludeId: excludeId || 0 },
    )
    if (barcodeRows.length) throw conflict(`Barcode "${barcode}" is already used by another product`, 'DUPLICATE_BARCODE')
  }
}

async function getProduct(id) {
  const row = await queryOne(`${PRODUCT_SELECT} WHERE p.id = :id AND p.deleted_at IS NULL`, { id })
  if (!row) throw notFound('Product not found')
  const images = await query(
    'SELECT id, image_url, is_primary, sort_order FROM product_images WHERE product_id = :id ORDER BY is_primary DESC, sort_order ASC, id ASC',
    { id },
  )
  return serializeProduct(row, images.map((image) => ({ ...image, isPrimary: bool(image.is_primary) })))
}

export const list = asyncHandler(async (req, res) => {
  const {
    search, q, category_id, stock_type, status, stock_status,
    website, pos, featured, sort = 'updated', order = 'desc',
    page = 1, perPage = 10,
  } = req.query
  const term = search || q
  const conditions = ['p.deleted_at IS NULL']
  const params = {}

  if (term) {
    conditions.push('(p.product_name LIKE :term OR p.sku LIKE :term OR p.barcode LIKE :term)')
    params.term = `%${term}%`
  }
  if (category_id) {
    conditions.push('(p.category_id = :category_id OR p.subcategory_id = :category_id)')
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
  if (stock_status === 'low') conditions.push("p.stock_type = 'physical' AND i.available_stock > 0 AND i.available_stock <= i.reorder_level")
  if (stock_status === 'out') conditions.push("p.stock_type = 'physical' AND i.available_stock = 0")
  if (stock_status === 'in') conditions.push("p.stock_type = 'physical' AND i.available_stock > i.reorder_level")
  if (website === 'true' || website === 'false') {
    conditions.push('p.show_on_website = :website')
    params.website = website === 'true' ? 1 : 0
  }
  if (pos === 'true' || pos === 'false') {
    conditions.push('p.show_in_flutter_pos = :pos')
    params.pos = pos === 'true' ? 1 : 0
  }
  if (featured === 'true') conditions.push('p.is_featured = 1')

  const where = conditions.join(' AND ')
  const sortColumns = {
    name: 'p.product_name', price: 'p.selling_price', stock: 'i.available_stock',
    created: 'p.created_at', updated: 'p.updated_at', sku: 'p.sku',
  }
  const sortColumn = sortColumns[sort] || sortColumns.updated
  const direction = String(order).toLowerCase() === 'asc' ? 'ASC' : 'DESC'
  const limit = Math.min(Math.max(1, Number(perPage) || 10), 100)
  const currentPage = Math.max(1, Number(page) || 1)
  const offset = (currentPage - 1) * limit

  const [rows, countRow] = await Promise.all([
    query(`${PRODUCT_SELECT} WHERE ${where} ORDER BY ${sortColumn} ${direction}, p.id DESC LIMIT ${limit} OFFSET ${offset}`, params),
    queryOne(`SELECT COUNT(*) AS total FROM products p LEFT JOIN inventory i ON i.product_id = p.id WHERE ${where}`, params),
  ])

  return paginated(res, rows.map((row) => serializeProduct(row)), {
    page: currentPage, perPage: limit, total: countRow.total,
  })
})

export const getById = asyncHandler(async (req, res) => {
  return success(res, await getProduct(req.params.id))
})

// Dropdown data for the product form.
export const options = asyncHandler(async (req, res) => {
  const [suppliers, locations] = await Promise.all([
    query('SELECT id, supplier_name FROM suppliers WHERE is_active = 1 ORDER BY supplier_name'),
    query('SELECT id, name, code FROM store_locations WHERE is_active = 1 ORDER BY name'),
  ])
  return success(res, { suppliers, locations })
})

export const create = asyncHandler(async (req, res) => {
  const b = req.body
  const stockType = b.stock_type || 'physical'
  const savedImages = await saveImages(req.files || [])
  const connection = await getConnection()

  try {
    await connection.beginTransaction()
    await checkDuplicates(connection, b.sku.trim(), b.barcode?.trim() || null)
    const supplierId = await ensureSupplier(connection, b)
    const slug = await uniqueSlug(connection, b.product_name, b.sku)

    const [result] = await connection.execute(
      `INSERT INTO products (
        product_name, slug, description, sku, barcode, category_id, subcategory_id, brand, weight, unit,
        selling_price, mrp, purchase_cost, gst_percentage, gst_included, stock_type,
        supplier_id, supplier_sku, supplier_cost, delivery_lead_time, supplier_managed_stock,
        show_on_website, show_in_flutter_pos, is_featured, status, created_by, updated_by
      ) VALUES (
        :product_name, :slug, :description, :sku, :barcode, :category_id, :subcategory_id, :brand, :weight, :unit,
        :selling_price, :mrp, :purchase_cost, :gst_percentage, :gst_included, :stock_type,
        :supplier_id, :supplier_sku, :supplier_cost, :delivery_lead_time, :supplier_managed_stock,
        :show_on_website, :show_in_flutter_pos, :is_featured, :status, :created_by, :updated_by
      )`,
      {
        product_name: b.product_name.trim(),
        slug,
        description: b.description || null,
        sku: b.sku.trim(),
        barcode: b.barcode?.trim() || null,
        category_id: parseIntegerOrNull(b.category_id),
        subcategory_id: parseIntegerOrNull(b.subcategory_id),
        brand: b.brand?.trim() || null,
        weight: parseNumberOrNull(b.weight),
        unit: b.unit || 'piece',
        selling_price: b.selling_price,
        mrp: b.mrp,
        purchase_cost: b.purchase_cost || 0,
        gst_percentage: b.gst_percentage || 0,
        gst_included: parseBoolean(b.gst_included, true) ? 1 : 0,
        stock_type: stockType,
        supplier_id: stockType === 'dropshipping' ? supplierId : null,
        supplier_sku: stockType === 'dropshipping' ? b.supplier_sku?.trim() || null : null,
        supplier_cost: stockType === 'dropshipping' ? parseNumberOrNull(b.supplier_cost) : null,
        delivery_lead_time: stockType === 'dropshipping' ? parseIntegerOrNull(b.delivery_lead_time) : null,
        supplier_managed_stock: stockType === 'dropshipping' && parseBoolean(b.supplier_managed_stock, true) ? 1 : 0,
        show_on_website: parseBoolean(b.show_on_website) ? 1 : 0,
        show_in_flutter_pos: parseBoolean(b.show_in_flutter_pos) ? 1 : 0,
        is_featured: parseBoolean(b.is_featured) ? 1 : 0,
        status: b.status || 'active',
        created_by: req.user.id,
        updated_by: req.user.id,
      },
    )
    const productId = result.insertId

    const initialStock = stockType === 'physical' ? Number(b.available_stock || 0) : 0
    const [invResult] = await connection.execute(
      `INSERT INTO inventory (product_id, available_stock, reorder_level, store_location_id)
       VALUES (:product_id, :available_stock, :reorder_level, :store_location_id)`,
      {
        product_id: productId,
        available_stock: initialStock,
        reorder_level: stockType === 'physical' ? Number(b.reorder_level || 0) : 0,
        store_location_id: stockType === 'physical' ? parseIntegerOrNull(b.store_location_id) : null,
      },
    )
    if (initialStock > 0) {
      await connection.execute(
        `INSERT INTO inventory_transactions
          (inventory_id, product_id, previous_stock, updated_stock, quantity_changed, adjustment_type, reason, updated_by)
         VALUES (:inventory_id, :product_id, 0, :updated_stock, :updated_stock, 'increase', :reason, :updated_by)`,
        { inventory_id: invResult.insertId, product_id: productId, updated_stock: initialStock, reason: 'Opening stock on product creation', updated_by: req.user.id },
      )
    }

    const primaryIndex = Math.max(0, Number(b.primary_image_index || 0))
    for (let i = 0; i < savedImages.length; i++) {
      await connection.execute(
        'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (:product_id, :image_url, :is_primary, :sort_order)',
        { product_id: productId, image_url: savedImages[i].url, is_primary: i === primaryIndex ? 1 : 0, sort_order: i },
      )
    }

    await connection.commit()
    return success(res, await getProduct(productId), 'Product created', 201)
  } catch (error) {
    await connection.rollback()
    await Promise.all(savedImages.map((image) => removeImage(image.url)))
    throw error
  } finally {
    connection.release()
  }
})

export const update = asyncHandler(async (req, res) => {
  const id = req.params.id
  const b = req.body
  const existing = await queryOne('SELECT * FROM products WHERE id = :id AND deleted_at IS NULL', { id })
  if (!existing) throw notFound('Product not found')

  const savedImages = await saveImages(req.files || [])
  const connection = await getConnection()
  let removedUrls = []

  try {
    await connection.beginTransaction()
    await checkDuplicates(connection, b.sku.trim(), b.barcode?.trim() || null, id)
    const stockType = b.stock_type || existing.stock_type
    const supplierId = stockType === 'dropshipping' ? await ensureSupplier(connection, b) : null

    await connection.execute(
      `UPDATE products SET
        product_name = :product_name, description = :description, sku = :sku, barcode = :barcode,
        category_id = :category_id, subcategory_id = :subcategory_id, brand = :brand, weight = :weight, unit = :unit,
        selling_price = :selling_price, mrp = :mrp, purchase_cost = :purchase_cost,
        gst_percentage = :gst_percentage, gst_included = :gst_included, stock_type = :stock_type,
        supplier_id = :supplier_id, supplier_sku = :supplier_sku, supplier_cost = :supplier_cost,
        delivery_lead_time = :delivery_lead_time, supplier_managed_stock = :supplier_managed_stock,
        show_on_website = :show_on_website, show_in_flutter_pos = :show_in_flutter_pos,
        is_featured = :is_featured, status = :status, updated_by = :updated_by
       WHERE id = :id`,
      {
        id,
        product_name: b.product_name.trim(),
        description: b.description || null,
        sku: b.sku.trim(),
        barcode: b.barcode?.trim() || null,
        category_id: parseIntegerOrNull(b.category_id),
        subcategory_id: parseIntegerOrNull(b.subcategory_id),
        brand: b.brand?.trim() || null,
        weight: parseNumberOrNull(b.weight),
        unit: b.unit || existing.unit,
        selling_price: b.selling_price,
        mrp: b.mrp,
        purchase_cost: b.purchase_cost || 0,
        gst_percentage: b.gst_percentage || 0,
        gst_included: parseBoolean(b.gst_included, bool(existing.gst_included)) ? 1 : 0,
        stock_type: stockType,
        supplier_id: supplierId,
        supplier_sku: stockType === 'dropshipping' ? b.supplier_sku?.trim() || null : null,
        supplier_cost: stockType === 'dropshipping' ? parseNumberOrNull(b.supplier_cost) : null,
        delivery_lead_time: stockType === 'dropshipping' ? parseIntegerOrNull(b.delivery_lead_time) : null,
        supplier_managed_stock: stockType === 'dropshipping' && parseBoolean(b.supplier_managed_stock, true) ? 1 : 0,
        show_on_website: parseBoolean(b.show_on_website, bool(existing.show_on_website)) ? 1 : 0,
        show_in_flutter_pos: parseBoolean(b.show_in_flutter_pos, bool(existing.show_in_flutter_pos)) ? 1 : 0,
        is_featured: parseBoolean(b.is_featured, bool(existing.is_featured)) ? 1 : 0,
        status: b.status || existing.status,
        updated_by: req.user.id,
      },
    )

    // Stock fields only apply to physical products. Dropshipping stock is
    // supplier-managed and is never deducted from physical inventory.
    const [invRows] = await connection.execute('SELECT * FROM inventory WHERE product_id = :id FOR UPDATE', { id })
    if (!invRows.length) throw badRequest('Inventory record for this product is missing')
    const inventory = invRows[0]
    const previousStock = Number(inventory.available_stock)
    const newStock = stockType === 'physical' && b.available_stock !== undefined
      ? Number(b.available_stock) : previousStock
    const reorderLevel = stockType === 'physical' && b.reorder_level !== undefined
      ? Number(b.reorder_level) : Number(inventory.reorder_level)
    const locationId = stockType === 'physical' && b.store_location_id !== undefined
      ? parseIntegerOrNull(b.store_location_id) : inventory.store_location_id

    await connection.execute(
      'UPDATE inventory SET available_stock = :stock, reorder_level = :reorder, store_location_id = :location WHERE id = :id',
      { id: inventory.id, stock: newStock, reorder: reorderLevel, location: locationId },
    )
    if (newStock !== previousStock) {
      await connection.execute(
        `INSERT INTO inventory_transactions
          (inventory_id, product_id, previous_stock, updated_stock, quantity_changed, adjustment_type, reason, updated_by)
         VALUES (:inventory_id, :product_id, :previous, :updated, :changed, :type, :reason, :updated_by)`,
        {
          inventory_id: inventory.id, product_id: id, previous: previousStock, updated: newStock,
          changed: newStock - previousStock, type: newStock > previousStock ? 'increase' : 'decrease',
          reason: b.stock_adjustment_reason?.trim() || 'Stock changed in product edit',
          updated_by: req.user.id,
        },
      )
    }

    // Images: remove selected, append new, and guarantee exactly one primary.
    const removeIds = parseJsonArray(b.remove_image_ids).map(Number).filter(Boolean)
    const [currentImages] = await connection.execute(
      'SELECT * FROM product_images WHERE product_id = :id ORDER BY is_primary DESC, sort_order ASC, id ASC', { id },
    )
    const toRemove = currentImages.filter((image) => removeIds.includes(Number(image.id)))
    removedUrls = toRemove.map((image) => image.image_url)
    if (toRemove.length) {
      await connection.execute(`DELETE FROM product_images WHERE id IN (${toRemove.map(() => '?').join(',')})`, toRemove.map((image) => image.id))
    }

    const [remaining] = await connection.execute(
      'SELECT * FROM product_images WHERE product_id = :id ORDER BY is_primary DESC, sort_order ASC, id ASC', { id },
    )
    const requestedPrimary = b.primary_image_id
    const isNewPrimary = typeof requestedPrimary === 'string' && requestedPrimary.startsWith('new-')
    const existingPrimaryId = !isNewPrimary && requestedPrimary && remaining.some(
      (image) => String(image.id) === String(requestedPrimary),
    ) ? Number(requestedPrimary) : null
    await connection.execute('UPDATE product_images SET is_primary = 0 WHERE product_id = :id', { id })

    if (remaining.length) {
      const primaryId = existingPrimaryId || (!isNewPrimary && !savedImages.length ? Number(remaining[0].id) : null)
      if (primaryId) await connection.execute('UPDATE product_images SET is_primary = 1 WHERE id = :imageId', { imageId: primaryId })
    }
    for (let i = 0; i < savedImages.length; i++) {
      const isPrimary = isNewPrimary
        ? requestedPrimary === `new-${i}`
        : !existingPrimaryId && !remaining.length && i === 0
      await connection.execute(
        'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (:product_id, :image_url, :is_primary, :sort_order)',
        { product_id: id, image_url: savedImages[i].url, is_primary: isPrimary ? 1 : 0, sort_order: remaining.length + i },
      )
    }

    await connection.commit()
    await Promise.all(removedUrls.map(removeImage))
    return success(res, await getProduct(id), 'Product updated')
  } catch (error) {
    await connection.rollback()
    await Promise.all(savedImages.map((image) => removeImage(image.url)))
    throw error
  } finally {
    connection.release()
  }
})

// Soft deletion preserves historical inventory transactions and references.
export const remove = asyncHandler(async (req, res) => {
  const product = await queryOne('SELECT id FROM products WHERE id = :id AND deleted_at IS NULL', { id: req.params.id })
  if (!product) throw notFound('Product not found')

  await query(
    "UPDATE products SET deleted_at = NOW(), status = 'inactive', updated_by = :adminId WHERE id = :id",
    { id: product.id, adminId: req.user.id },
  )
  return success(res, null, 'Product deleted. It was deactivated so historical records remain intact.')
})

export const addImages = asyncHandler(async (req, res) => {
  const product = await queryOne('SELECT id FROM products WHERE id = :id AND deleted_at IS NULL', { id: req.params.id })
  if (!product) throw notFound('Product not found')
  if (!req.files?.length) throw badRequest('Select at least one image')

  const saved = await saveImages(req.files)
  const connection = await getConnection()
  try {
    await connection.beginTransaction()
    const [existing] = await connection.execute('SELECT COUNT(*) AS count FROM product_images WHERE product_id = :id', { id: product.id })
    for (let i = 0; i < saved.length; i++) {
      await connection.execute(
        'INSERT INTO product_images (product_id, image_url, is_primary, sort_order) VALUES (:product_id, :image_url, :is_primary, :sort_order)',
        { product_id: product.id, image_url: saved[i].url, is_primary: existing[0].count === 0 && i === 0 ? 1 : 0, sort_order: existing[0].count + i },
      )
    }
    await connection.commit()
    return success(res, (await getProduct(product.id)).images, 'Images uploaded', 201)
  } catch (error) {
    await connection.rollback()
    await Promise.all(saved.map((image) => removeImage(image.url)))
    throw error
  } finally {
    connection.release()
  }
})

export const deleteImage = asyncHandler(async (req, res) => {
  const image = await queryOne(`
    SELECT pi.* FROM product_images pi JOIN products p ON p.id = pi.product_id
    WHERE pi.id = :imageId AND pi.product_id = :productId AND p.deleted_at IS NULL
  `, { imageId: req.params.imageId, productId: req.params.id })
  if (!image) throw notFound('Image not found')

  await query('DELETE FROM product_images WHERE id = :id', { id: image.id })
  const [remaining] = await query('SELECT id FROM product_images WHERE product_id = :id ORDER BY is_primary DESC, sort_order ASC, id ASC', { id: req.params.id })
  if (remaining.length && !remaining.some((row) => Number(row.id) === Number(image.id))) {
    await query('UPDATE product_images SET is_primary = 1 WHERE id = :id', { id: remaining[0].id })
  }
  await removeImage(image.image_url)
  return success(res, null, 'Image removed')
})
