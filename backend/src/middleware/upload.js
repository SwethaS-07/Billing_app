import multer from 'multer'
import { env } from '../config/env.js'
import { imageErrorMessage, isAllowedImage } from '../utils/files.js'

const storage = multer.memoryStorage()
const maxBytes = env.maxUploadMB * 1024 * 1024

export const uploadImages = multer({
  storage,
  limits: { fileSize: maxBytes, files: env.maxImages },
  fileFilter: (req, file, cb) => {
    if (!isAllowedImage(file)) return cb(new Error(imageErrorMessage()))
    cb(null, true)
  },
}).array('images', env.maxImages)

export const uploadCategoryImage = multer({
  storage,
  limits: { fileSize: maxBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!isAllowedImage(file)) return cb(new Error(imageErrorMessage()))
    cb(null, true)
  },
}).single('image')

export const uploadCsv = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = file.mimetype === 'text/csv' || file.mimetype === 'application/csv' || file.originalname.toLowerCase().endsWith('.csv')
    cb(ok ? null : new Error('Only CSV files are accepted'), ok)
  },
}).single('file')
