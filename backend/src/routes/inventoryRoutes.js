import { Router } from 'express'
import { adjust, getById, history, list, lowStock, outOfStock } from '../controllers/inventoryController.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import { adjustStockValidator, inventoryIdValidator } from '../validators/inventoryValidator.js'

const router = Router()
router.use(authenticate)

router.get('/', list)
router.get('/low-stock', lowStock)
router.get('/out-of-stock', outOfStock)
router.get('/:id/history', inventoryIdValidator, validate, history)
router.get('/:id', inventoryIdValidator, validate, getById)
router.put('/:id/adjust', authorize('super_admin', 'admin'), inventoryIdValidator, adjustStockValidator, validate, adjust)

export default router
