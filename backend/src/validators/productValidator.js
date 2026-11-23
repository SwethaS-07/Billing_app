import { body, param } from 'express-validator'

const money = (field, required = true) => {
  const chain = body(field)
  if (required) chain.exists({ nullable: false }).withMessage(`${field} is required`)
  else chain.optional({ nullable: true })
  return chain.isDecimal({ min: 0 }).withMessage('Enter a valid positive amount')
}

export const productValidator = [
  body('product_name').trim().notEmpty().withMessage('Product name is required').isLength({ max: 200 }).withMessage('Name is too long'),
  body('description').optional({ nullable: true }).trim().isLength({ max: 10000 }).withMessage('Description is too long'),
  body('sku').trim().notEmpty().withMessage('SKU is required').isLength({ max: 80 }).withMessage('SKU is too long')
    .matches(/^[A-Za-z0-9\-_/.]+$/).withMessage('SKU may only contain letters, numbers, dashes, underscores, dots and slashes'),
  body('barcode').optional({ nullable: true }).trim().isLength({ max: 80 }).withMessage('Barcode is too long'),
  body('category_id').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Invalid category'),
  body('subcategory_id').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Invalid subcategory'),
  body('brand').optional({ nullable: true }).trim().isLength({ max: 120 }).withMessage('Brand is too long'),
  body('weight').optional({ nullable: true }).isFloat({ min: 0 }).withMessage('Invalid weight'),
  body('unit').optional().isIn(['kg', 'g', 'litre', 'ml', 'piece', 'pack', 'other']).withMessage('Invalid unit'),

  money('selling_price'),
  money('mrp'),
  money('purchase_cost', false),
  money('gst_percentage', false).bail().custom((value) => Number(value) <= 100).withMessage('GST cannot exceed 100%'),
  body('mrp').custom((value, { req }) => {
    if (Number(value) < Number(req.body.selling_price)) {
      throw new Error('MRP cannot be lower than the selling price')
    }
    return true
  }),
  body('gst_included').optional().isBoolean().withMessage('Invalid GST setting'),

  body('stock_type').optional().isIn(['physical', 'dropshipping']).withMessage('Invalid stock type'),
  body('available_stock').optional().isInt({ min: 0 }).withMessage('Stock must be 0 or more'),
  body('reorder_level').optional().isInt({ min: 0 }).withMessage('Reorder level must be 0 or more'),
  body('store_location_id').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Invalid store location'),
  body('supplier_id').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Invalid supplier'),
  body('supplier_sku').optional({ nullable: true }).trim().isLength({ max: 80 }).withMessage('Supplier SKU is too long'),
  body('supplier_cost').optional({ nullable: true }).isDecimal({ min: 0 }).withMessage('Invalid supplier cost'),
  body('delivery_lead_time').optional({ nullable: true }).isInt({ min: 0 }).withMessage('Invalid delivery lead time'),
  body('supplier_managed_stock').optional().isBoolean().withMessage('Invalid supplier stock setting'),

  body('show_on_website').optional().isBoolean().withMessage('Invalid website visibility'),
  body('show_in_flutter_pos').optional().isBoolean().withMessage('Invalid Flutter POS visibility'),
  body('is_featured').optional().isBoolean().withMessage('Invalid featured setting'),
  body('status').optional().isIn(['active', 'inactive']).withMessage('Invalid status'),
  body('stock_adjustment_reason').optional().trim().isLength({ max: 255 }),

  body().custom((value) => {
    if (value.stock_type === 'dropshipping' && !value.supplier_id && !value.supplier_name) {
      throw new Error('Supplier is required for dropshipping products')
    }
    return true
  }),
]

export const productIdValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid product id'),
]

export const imageIdValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid product id'),
  param('imageId').isInt({ min: 1 }).withMessage('Invalid image id'),
]
