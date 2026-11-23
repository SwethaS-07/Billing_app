import { Router } from 'express'
import { create, getById, list, remove, update } from '../controllers/categoryController.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { uploadCategoryImage } from '../middleware/upload.js'
import { validate } from '../middleware/validate.js'
import { categoryIdValidator, categoryValidator } from '../validators/categoryValidator.js'

const router = Router()
router.use(authenticate)

router.get('/', list)
router.get('/:id', categoryIdValidator, validate, getById)
router.post('/', authorize('super_admin', 'admin'), uploadCategoryImage, categoryValidator, validate, create)
router.put('/:id', authorize('super_admin', 'admin'), categoryIdValidator, uploadCategoryImage, categoryValidator, validate, update)
router.delete('/:id', authorize('super_admin', 'admin'), categoryIdValidator, validate, remove)

export default router
