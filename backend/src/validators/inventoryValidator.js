import { body, param } from 'express-validator'

export const inventoryIdValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid inventory id'),
]

export const adjustStockValidator = [
  body('available_stock')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock must be a whole number of 0 or more'),
  body('quantity')
    .optional()
    .isInt()
    .withMessage('Quantity change must be a whole number'),
  body('reason').trim().isLength({ min: 3, max: 255 }).withMessage('Provide a reason of at least 3 characters'),
  body().custom((value) => {
    if (value.available_stock === undefined && value.quantity === undefined) {
      throw new Error('Provide either available_stock or quantity')
    }
    if (value.available_stock !== undefined && value.quantity !== undefined) {
      throw new Error('Provide either available_stock or quantity, not both')
    }
    return true
  }),
]

export const historyIdValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid inventory id'),
]
