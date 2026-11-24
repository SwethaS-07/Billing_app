import { Router } from 'express'
import {
  addImages, create, deleteImage, getById, list, options, remove, update,
} from '../controllers/productController.js'
import { importProducts, template } from '../controllers/importController.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { uploadCsv, uploadImages } from '../middleware/upload.js'
import { validate } from '../middleware/validate.js'
import {
  imageIdValidator, productIdValidator, productValidator,
} from '../validators/productValidator.js'

const router = Router()
router.use(authenticate)

// Import routes must be declared before /:id
router.get('/import/template', authorize('super_admin', 'admin'), template)
router.post('/import', authorize('super_admin', 'admin'), uploadCsv, importProducts)

router.get('/', list)
router.get('/options', options)
router.get('/:id', productIdValidator, validate, getById)
router.post('/', authorize('super_admin', 'admin'), uploadImages, productValidator, validate, create)
router.put('/:id', authorize('super_admin', 'admin'), productIdValidator, uploadImages, productValidator, validate, update)
router.delete('/:id', authorize('super_admin', 'admin'), productIdValidator, validate, remove)

router.post('/:id/images', authorize('super_admin', 'admin'), productIdValidator, uploadImages, addImages)
router.delete('/:id/images/:imageId', authorize('super_admin', 'admin'), imageIdValidator, validate, deleteImage)

export default router
