import { Router } from 'express'
import authRoutes from './authRoutes.js'
import categoryRoutes from './categoryRoutes.js'
import dashboardRoutes from './dashboardRoutes.js'
import inventoryRoutes from './inventoryRoutes.js'
import productRoutes from './productRoutes.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()

router.use('/auth', authRoutes)
router.use('/dashboard', authenticate, dashboardRoutes)
router.use('/products', productRoutes)
router.use('/categories', categoryRoutes)
router.use('/inventory', inventoryRoutes)

export default router
