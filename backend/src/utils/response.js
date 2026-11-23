export function success(res, data = null, message = null, status = 200, meta = null) {
  const body = { success: true, data }
  if (message) body.message = message
  if (meta) body.meta = meta
  return res.status(status).json(body)
}

export function paginated(res, items, { page, perPage, total }) {
  return success(res, items, null, 200, {
    pagination: {
      page,
      perPage,
      total,
      totalPages: Math.max(1, Math.ceil(total / perPage)),
    },
  })
}

export function fail(res, status, message, code = 'ERROR', details = null) {
  const error = { code, message }
  if (details) error.details = details
  return res.status(status).json({ success: false, error })
}
