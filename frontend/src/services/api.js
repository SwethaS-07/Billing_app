import axios from 'axios'

const TOKEN_KEY = 'arunijone.token'

export const tokenStore = {
  get() {
    return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY)
  },
  set(token, remember = false) {
    this.clear()
    if (remember) localStorage.setItem(TOKEN_KEY, token)
    else sessionStorage.setItem(TOKEN_KEY, token)
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
  },
}

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
      tokenStore.clear()
      window.dispatchEvent(new Event('arunijone:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export const errorMessage = (error) => {
  const body = error.response?.data
  const status = error.response?.status

  if (!error.response) {
    return 'Cannot reach the API. Start the backend server (npm run dev --prefix backend) and check MySQL configuration.'
  }
  if (status >= 500) {
    const text = typeof body === 'string' ? body : JSON.stringify(body || '')
    if (/ECONNREFUSED|ECONNRESET|proxy|connect/i.test(text)) {
      return 'Backend API is not running on port 4000. Start it with npm run dev --prefix backend.'
    }
    if (!body?.error?.message) {
      return 'Backend API is unavailable. Check that the API is running and MySQL is configured.'
    }
  }
  return body?.error?.message || error.message || 'Something went wrong. Please try again.'
}

export const authApi = {
  login: (email, password) => api.post('/auth/login', { email, password }),
  logout: () => api.post('/auth/logout'),
  me: () => api.get('/auth/me'),
  registrationStatus: () => api.get('/auth/registration-status'),
  register: (payload) => api.post('/auth/register', payload),
}

export const dashboardApi = {
  summary: () => api.get('/dashboard/summary'),
  inventoryStats: () => api.get('/dashboard/inventory-stats'),
  recentActivity: () => api.get('/dashboard/recent-activity'),
}

export const productsApi = {
  list: (params) => api.get('/products', { params }),
  options: () => api.get('/products/options'),
  get: (id) => api.get(`/products/${id}`),
  create: (data) => api.post('/products', data),
  update: (id, data) => api.put(`/products/${id}`, data),
  remove: (id) => api.delete(`/products/${id}`),
  addImages: (id, files) => {
    const body = new FormData()
    files.forEach((file) => body.append('images', file))
    return api.post(`/products/${id}/images`, body)
  },
  deleteImage: (productId, imageId) => api.delete(`/products/${productId}/images/${imageId}`),
  template: () => api.get('/products/import/template', { responseType: 'blob' }),
  import: (file, confirm = false) => {
    const body = new FormData()
    body.append('file', file)
    body.append('confirm', String(confirm))
    return api.post('/products/import', body)
  },
}

export const categoriesApi = {
  list: (params) => api.get('/categories', { params }),
  get: (id) => api.get(`/categories/${id}`),
  create: (data) => api.post('/categories', data),
  update: (id, data) => api.put(`/categories/${id}`, data),
  remove: (id) => api.delete(`/categories/${id}`),
}

export const inventoryApi = {
  list: (params) => api.get('/inventory', { params }),
  lowStock: (params) => api.get('/inventory/low-stock', { params }),
  outOfStock: (params) => api.get('/inventory/out-of-stock', { params }),
  get: (id) => api.get(`/inventory/${id}`),
  history: (id) => api.get(`/inventory/${id}/history`),
  adjust: (id, payload) => api.put(`/inventory/${id}/adjust`, payload),
}

export const toFormData = (values) => {
  const body = new FormData()
  Object.entries(values).forEach(([key, value]) => {
    if (value === undefined || value === null) return
    body.append(key, typeof value === 'boolean' ? String(value) : String(value))
  })
  return body
}

export const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export default api
