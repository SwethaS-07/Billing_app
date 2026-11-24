import { body, param } from 'express-validator'

export const categoryValidator = [
  body('name').trim().notEmpty().withMessage('Category name is required').isLength({ max: 120 }).withMessage('Name is too long'),
  body('description').optional({ nullable: true }).trim().isLength({ max: 2000 }).withMessage('Description is too long'),
  body('parent_id').optional({ nullable: true }).isInt({ min: 1 }).withMessage('Invalid parent category'),
  body('sort_order').optional({ nullable: true }).isInt({ min: 0 }).withMessage('Invalid sort order'),
  body('is_active').optional().isBoolean().withMessage('Invalid active status'),
]

export const categoryIdValidator = [
  param('id').isInt({ min: 1 }).withMessage('Invalid category id'),
]
