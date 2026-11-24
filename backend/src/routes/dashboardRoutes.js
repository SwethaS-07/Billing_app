import { Router } from 'express'
import { recentActivity, inventoryStats, summary } from '../controllers/dashboardController.js'

const router = Router()

router.get('/summary', summary)
router.get('/inventory-stats', inventoryStats)
router.get('/recent-activity', recentActivity)

export default router
