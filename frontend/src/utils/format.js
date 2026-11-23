export const money = (value) => new Intl.NumberFormat('en-IN', {
  style: 'currency', currency: 'INR', maximumFractionDigits: 2,
}).format(Number(value || 0))

export const compactMoney = (value) => {
  const n = Number(value || 0)
  if (n >= 100000) return `₹${(n / 100000).toFixed(2).replace(/\.00$/, '')}L`
  if (n >= 1000) return `₹${(n / 1000).toFixed(2).replace(/\.00$/, '')}k`
  return money(n)
}

export const num = (value) => new Intl.NumberFormat('en-IN').format(Number(value || 0))

export const date = (value) => {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

export const dateTime = (value) => {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export const initials = (name) => String(name || '?')
  .split(' ')
  .filter(Boolean)
  .slice(0, 2)
  .map((word) => word[0])
  .join('')
  .toUpperCase()

export const imageUrl = (path) => {
  if (!path) return null
  if (/^https?:\/\//.test(path) || path.startsWith('data:')) return path
  return path.startsWith('/') ? path : `/${path}`
}
