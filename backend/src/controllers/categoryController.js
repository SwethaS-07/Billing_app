import { query, queryOne, getConnection } from '../config/database.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import { badRequest, conflict, notFound } from '../utils/errors.js'
import { parseBoolean, parseIntegerOrNull, removeImage, saveImages, slugify } from '../utils/files.js'
import { success, paginated } from '../utils/response.js'

const SELECT_CATEGORY = `
  SELECT c.*, p.name AS parent_name,
         (SELECT COUNT(*) FROM products pr WHERE pr.category_id = c.id OR pr.subcategory_id = c.id) AS product_count
  FROM categories c LEFT JOIN categories p ON p.id = c.parent_id
`

function buildTree(rows) {
  const map = new Map(rows.map((row) => [row.id, { ...row, children: [] }]))
  const roots = []
  for (const row of map.values()) {
    if (row.parent_id && map.has(row.parent_id)) map.get(row.parent_id).children.push(row)
    else roots.push(row)
  }
  return roots
}

async function uniqueSlug(name, excludeId = null) {
  const base = slugify(name) || `category-${Date.now()}`
  let slug = base
  let suffix = 2
  while (true) {
    const row = await queryOne('SELECT id FROM categories WHERE slug = :slug AND id <> :excludeId', {
      slug,
      excludeId: excludeId || 0,
    })
    if (!row) return slug
    slug = `${base}-${suffix++}`
  }
}

export const list = asyncHandler(async (req, res) => {
  const { search, active, tree, page = 1, perPage = 100 } = req.query
  const conditions = []
  const params = {}

  if (search) {
    conditions.push('(c.name LIKE :search OR c.description LIKE :search)')
    params.search = `%${search}%`
  }
  if (active === 'true' || active === 'false') {
    conditions.push('c.is_active = :active')
    params.active = active === 'true' ? 1 : 0
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
  const limit = Math.min(Number(perPage) || 100, 200)
  const offset = (Math.max(1, Number(page) || 1) - 1) * limit
  const rows = await query(`${SELECT_CATEGORY} ${where} ORDER BY c.sort_order, c.name LIMIT ${limit} OFFSET ${offset}`, params)
  const total = (await queryOne(`SELECT COUNT(*) AS total FROM categories c ${where}`, params)).total

  const data = tree === 'true' ? buildTree(rows) : rows
  return paginated(res, data, { page: Math.max(1, Number(page) || 1), perPage: limit, total })
})

export const getById = asyncHandler(async (req, res) => {
  const category = await queryOne(`${SELECT_CATEGORY} WHERE c.id = :id`, { id: req.params.id })
  if (!category) throw notFound('Category not found')
  return success(res, category)
})

export const create = asyncHandler(async (req, res) => {
  const parentId = parseIntegerOrNull(req.body.parent_id)
  if (parentId) {
    const parent = await queryOne('SELECT id FROM categories WHERE id = :id', { id: parentId })
    if (!parent) throw badRequest('Parent category does not exist')
  }

  const saved = await saveImages(req.file ? [req.file] : [])
  const connection = await getConnection()
  try {
    await connection.beginTransaction()
    const [result] = await connection.execute(
      `INSERT INTO categories (name, slug, description, parent_id, image_path, is_active, sort_order)
       VALUES (:name, :slug, :description, :parent_id, :image_path, :is_active, :sort_order)`,
      {
        name: req.body.name.trim(),
        slug: await uniqueSlug(req.body.name),
        description: req.body.description || null,
        parent_id: parentId,
        image_path: saved[0]?.url || null,
        is_active: parseBoolean(req.body.is_active, true) ? 1 : 0,
        sort_order: parseIntegerOrNull(req.body.sort_order) ?? 0,
      },
    )
    await connection.commit()
    const category = await queryOne(`${SELECT_CATEGORY} WHERE c.id = :id`, { id: result.insertId })
    return success(res, category, 'Category created', 201)
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
})

export const update = asyncHandler(async (req, res) => {
  const id = req.params.id
  const existing = await queryOne('SELECT * FROM categories WHERE id = :id', { id })
  if (!existing) throw notFound('Category not found')

  const parentId = parseIntegerOrNull(req.body.parent_id)
  if (parentId === Number(id)) throw badRequest('A category cannot be its own parent')
  if (parentId) {
    const descendants = await query(`
      WITH RECURSIVE tree AS (
        SELECT id FROM categories WHERE parent_id = :id
        UNION ALL
        SELECT c.id FROM categories c JOIN tree t ON c.parent_id = t.id
      ) SELECT id FROM tree
    `, { id })
    if (descendants.some((row) => Number(row.id) === parentId)) {
      throw badRequest('A subcategory cannot be selected as the parent')
    }
  }

  let imagePath = existing.image_path
  if (req.file) {
    const saved = await saveImages([req.file])
    imagePath = saved[0]?.url || imagePath
  } else if (req.body.remove_image === 'true' || req.body.remove_image === true) {
    imagePath = null
  }

  await query(
    `UPDATE categories SET name = :name, slug = :slug, description = :description, parent_id = :parent_id,
       image_path = :image_path, is_active = :is_active, sort_order = :sort_order WHERE id = :id`,
    {
      id,
      name: req.body.name.trim(),
      slug: await uniqueSlug(req.body.name, id),
      description: req.body.description || null,
      parent_id: parentId,
      image_path: imagePath,
      is_active: parseBoolean(req.body.is_active, true) ? 1 : 0,
      sort_order: parseIntegerOrNull(req.body.sort_order) ?? existing.sort_order,
    },
  )
  if (req.file && existing.image_path && existing.image_path !== imagePath) await removeImage(existing.image_path)

  const category = await queryOne(`${SELECT_CATEGORY} WHERE c.id = :id`, { id })
  return success(res, category, 'Category updated')
})

export const remove = asyncHandler(async (req, res) => {
  const category = await queryOne('SELECT * FROM categories WHERE id = :id', { id: req.params.id })
  if (!category) throw notFound('Category not found')

  const usage = await queryOne(`
    SELECT
      (SELECT COUNT(*) FROM categories WHERE parent_id = :id) AS children,
      (SELECT COUNT(*) FROM products WHERE category_id = :id OR subcategory_id = :id) AS products
  `, { id: category.id })

  if (usage.children > 0 || usage.products > 0) {
    throw conflict(
      `This category has ${usage.children} subcategories and ${usage.products} products. Reassign them or deactivate the category instead of deleting it.`,
      'CATEGORY_IN_USE',
    )
  }

  await query('DELETE FROM categories WHERE id = :id', { id: category.id })
  await removeImage(category.image_path)
  return success(res, null, 'Category deleted')
})
