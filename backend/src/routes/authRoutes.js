import { Router } from 'express'
import {
  login, logout, me, register, registrationStatus,
} from '../controllers/authController.js'
import { authenticate } from '../middleware/auth.js'
import { authLimiter, registrationLimiter } from '../middleware/rateLimit.js'
import { validate } from '../middleware/validate.js'
import { loginValidator } from '../validators/authValidator.js'
import { registerValidator } from '../validators/registerValidator.js'

const router = Router()

router.get('/registration-status', registrationStatus)
router.post('/register', registrationLimiter, registerValidator, validate, register)
router.post('/login', authLimiter, loginValidator, validate, login)
router.post('/logout', authenticate, logout)
router.get('/me', authenticate, me)

export default router
