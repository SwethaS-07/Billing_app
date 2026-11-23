import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, Boxes, Eye, Filter, Pencil, Plus, RotateCcw, Search,
  SlidersHorizontal, Trash2, Upload,
} from 'lucide-react'
import { categoriesApi, errorMessage, productsApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, LoadingBlock, Pagination,
} from '../components/ui'
import { imageUrl, money, num } from '../utils/format'

const stockTone = { in: 'success', low: 'warning', out: 'danger', supplier: 'info' }
const stockLabel = { in: 'In stock', low: 'Low stock', out: 'Out of stock', supplier: 'Supplier stock' }

export default function Products() {
  const [params, setParams] = useSearchParams()
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [pagination, setPagination] = useState({ page: 1, perPage: 10, total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [deleting, setDeleting] = useState(null)
  const [busy, setBusy] = useState(false)
  const [searchText, setSearchText] = useState(params.get('search') || '')
  const { toast } = useToast()
  const navigate = useNavigate()

  const queryString = params.toString()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const next = new URLSearchParams(queryString)
      if (!next.has('page')) next.set('page', '1')
      if (!next.has('perPage')) next.set('perPage', '10')
      const [productRes, categoryRes] = await Promise.all([
        productsApi.list(Object.fromEntries(next)),
        categoriesApi.list({ perPage: 200 }),
      ])
      setProducts(productRes.data.data)
      setPagination(productRes.data.meta.pagination)
      setCategories(categoryRes.data.data.filter((category) => !category.parent_id))
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setLoading(false)
    }
  }, [queryString, toast])

  useEffect(() => { load() }, [load])
  useEffect(() => { setSearchText(params.get('search') || '') }, [params])

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (value && value !== 'all') next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setParams(next)
  }

  const onSubmitSearch = (event) => {
    event.preventDefault()
    updateParam('search', searchText.trim())
  }

  const resetFilters = () => setParams(new URLSearchParams())

  const onDelete = async () => {
    if (!deleting) return
    setBusy(true)
    try {
      const res = await productsApi.remove(deleting.id)
      toast(res.data.message || 'Product deleted')
      setDeleting(null)
      load()
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold tracking-tight text-navy">Products & Inventory</h2>
          <p className="muted mt-1">{num(pagination.total)} products in your catalogue. Search and filters run against MySQL.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={Upload} onClick={() => navigate('/import')}>Import CSV</Button>
          <Button icon={Plus} onClick={() => navigate('/products/add')}>Add Product</Button>
        </div>
      </div>

      <Card>
        <form onSubmit={onSubmitSearch} className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-9" placeholder="Search by product name, SKU or barcode…" value={searchText} onChange={(event) => setSearchText(event.target.value)} />
          </div>
          <select className="input !w-auto min-w-40" value={params.get('category_id') || ''} onChange={(event) => updateParam('category_id', event.target.value)}>
            <option value="">All categories</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <select className="input !w-auto min-w-36" value={params.get('stock_type') || ''} onChange={(event) => updateParam('stock_type', event.target.value)}>
            <option value="">All stock types</option>
            <option value="physical">Physical shop</option>
            <option value="dropshipping">Dropshipping</option>
          </select>
          <select className="input !w-auto min-w-32" value={params.get('status') || ''} onChange={(event) => updateParam('status', event.target.value)}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <Button type="submit" variant="secondary" icon={Search}>Search</Button>
        </form>

        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-canvas/60 px-4 py-3">
          <Filter size={14} className="text-muted" />
          <span className="text-[12px] font-semibold text-muted">Quick filters:</span>
          {[
            ['stock_status', 'low', 'Low stock'], ['stock_status', 'out', 'Out of stock'],
            ['website', 'true', 'On website'], ['pos', 'true', 'In Flutter POS'],
            ['featured', 'true', 'Featured'],
          ].map(([key, value, label]) => {
            const active = params.get(key) === value
            return (
              <button key={label} onClick={() => updateParam(key, active ? '' : value)}
                className={`chip border transition ${active ? 'border-brand bg-brand-light text-brand-dark' : 'border-line bg-white text-muted hover:text-navy'}`}>
                {label}
              </button>
            )
          })}
          <span className="ml-auto flex items-center gap-2">
            <SlidersHorizontal size={14} className="text-muted" />
            <select className="input !w-auto !py-1.5 text-[12px]" value={params.get('sort') || 'updated'} onChange={(event) => updateParam('sort', event.target.value)}>
              <option value="updated">Sort: Recently updated</option>
              <option value="name">Sort: Name</option>
              <option value="price">Sort: Price</option>
              <option value="stock">Sort: Stock</option>
              <option value="created">Sort: Created</option>
            </select>
            <select className="input !w-auto !py-1.5 text-[12px]" value={params.get('order') || 'desc'} onChange={(event) => updateParam('order', event.target.value)}>
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
            <button onClick={resetFilters} className="rounded-lg p-1.5 text-muted hover:bg-white hover:text-navy" title="Reset filters" aria-label="Reset filters"><RotateCcw size={15} /></button>
          </span>
        </div>

        {loading ? <LoadingBlock label="Loading products from MySQL…" /> : products.length === 0 ? (
          <EmptyState icon={Boxes} title="No products found"
            description="Try changing your filters or add a new product to the catalogue."
            action={<Button icon={Plus} onClick={() => navigate('/products/add')}>Add Product</Button>} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1400px]">
              <thead className="bg-white"><tr>
                <th className="table-head">Image</th><th className="table-head">Product name</th>
                <th className="table-head">SKU</th><th className="table-head">Barcode / EAN</th>
                <th className="table-head">Category</th><th className="table-head">Stock type</th>
                <th className="table-head text-right">Selling price</th><th className="table-head text-right">MRP</th>
                <th className="table-head text-right">Available stock</th><th className="table-head">Website</th>
                <th className="table-head">Flutter POS</th><th className="table-head">Status</th>
                <th className="table-head text-right">Actions</th>
              </tr></thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id} className="hover:bg-canvas/50">
                    <td className="table-cell">
                      {product.imageUrl ? <img src={imageUrl(product.imageUrl)} alt={product.productName} className="h-10 w-10 rounded-lg border border-line object-cover" />
                        : <span className="grid h-10 w-10 place-items-center rounded-lg bg-canvas text-muted"><Boxes size={17} /></span>}
                    </td>
                    <td className="table-cell">
                      <Link to={`/products/${product.id}`} className="font-semibold text-navy hover:text-brand">{product.productName}</Link>
                      <span className="mt-0.5 block text-[11px] text-muted">{product.brand || '—'} · {product.unit}</span>
                    </td>
                    <td className="table-cell font-mono text-[12px]">{product.sku}</td>
                    <td className="table-cell font-mono text-[12px] text-muted">{product.barcode || '—'}</td>
                    <td className="table-cell">{product.categoryName || '—'}</td>
                    <td className="table-cell"><Badge tone={product.stockType === 'physical' ? 'neutral' : 'info'}>{product.stockType === 'physical' ? 'Physical shop' : 'Dropshipping'}</Badge></td>
                    <td className="table-cell text-right font-semibold">{money(product.sellingPrice)}</td>
                    <td className="table-cell text-right text-muted">{money(product.mrp)}</td>
                    <td className="table-cell text-right">
                      <span className="font-semibold">{product.stockType === 'dropshipping' ? '—' : num(product.availableStock)}</span>
                      {product.stockType === 'physical' && (
                        <span className={`mt-0.5 block text-[10px] ${product.stockStatus === 'out' ? 'text-rose-600' : product.stockStatus === 'low' ? 'text-amber-600' : 'text-muted'}`}>
                          {stockLabel[product.stockStatus]}
                        </span>
                      )}
                    </td>
                    <td className="table-cell"><Badge tone={product.showOnWebsite ? 'success' : 'neutral'} dot>{product.showOnWebsite ? 'Visible' : 'Hidden'}</Badge></td>
                    <td className="table-cell"><Badge tone={product.showInFlutterPos ? 'success' : 'neutral'} dot>{product.showInFlutterPos ? 'Visible' : 'Hidden'}</Badge></td>
                    <td className="table-cell"><Badge tone={product.status === 'active' ? 'success' : 'neutral'}>{product.status}</Badge></td>
                    <td className="table-cell">
                      <div className="flex items-center justify-end gap-1">
                        <Link to={`/products/${product.id}`} className="rounded-lg p-2 text-muted hover:bg-brand-light hover:text-brand" title="View"><Eye size={15} /></Link>
                        <Link to={`/products/${product.id}/edit`} className="rounded-lg p-2 text-muted hover:bg-sky-50 hover:text-sky-600" title="Edit"><Pencil size={15} /></Link>
                        <button onClick={() => setDeleting(product)} className="rounded-lg p-2 text-muted hover:bg-rose-50 hover:text-rose-600" title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && products.length > 0 && (
          <Pagination page={pagination.page} perPage={pagination.perPage} total={pagination.total} onChange={(page) => {
            const next = new URLSearchParams(params)
            next.set('page', String(page))
            setParams(next)
          }} />
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={onDelete} loading={busy}
        title="Delete product?"
        description={`"${deleting?.productName || ''}" will be deactivated and hidden from the catalogue. Historical inventory records are retained. This can be undone by restoring the database record.`}
        confirmLabel="Delete product"
      />
    </div>
  )
}
