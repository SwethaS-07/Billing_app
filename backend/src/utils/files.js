import { randomUUID } from 'node:crypto'
import { mkdir, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { env } from '../config/env.js'

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }

export function isAllowedImage(file) {
  return ALLOWED_TYPES.has(file.mimetype)
}

export function imageErrorMessage() {
  return 'Only JPG, PNG and WebP image files are allowed'
}

export async function saveImages(files = []) {
  if (!files.length) return []
  await mkdir(env.uploadDir, { recursive: true })
  const saved = []
  for (const file of files) {
    if (!isAllowedImage(file)) continue
    const name = `${Date.now()}-${randomUUID()}${EXTENSIONS[file.mimetype]}`
    await writeFile(path.join(env.uploadDir, name), file.buffer)
    saved.push({ filename: name, url: `/uploads/${name}` })
  }
  return saved
}

export async function removeImage(url) {
  if (!url || !url.startsWith('/uploads/')) return
  const filename = path.basename(url)
  try {
    await unlink(path.join(env.uploadDir, filename))
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Failed to remove image file:', error.message)
  }
}

export function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'boolean') return value
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase())
}

export function parseJsonArray(value) {
  if (!value) return []
  if (Array.isArray(value)) return value
  try {
    const parsed = JSON.parse(value)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function parseNumberOrNull(value) {
  if (value === undefined || value === null || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

export function parseIntegerOrNull(value) {
  const n = parseNumberOrNull(value)
  return n === null ? null : Math.trunc(n)
}

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200)
}
