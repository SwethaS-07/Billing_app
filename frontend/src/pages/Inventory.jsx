import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, ClipboardList, History, PackageX, Plus, RefreshCw, Search,
  Warehouse,
} from 'lucide-react'
import { errorMessage, inventoryApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import {
  Badge, Button, Card, EmptyState, Field, LoadingBlock, Modal, Pagination,
  SectionHeader, StatCard,
} from '../components/ui'
import { dateTime, imageUrl, money, num } from '../utils/format'

const statusTone = { in: 'success', low: 'warning', out: 'danger', supplier: 'info' }
const statusLabel = { in: 'In stock', low: 'Low stock', out: 'Out of stock', supplier: 'Supplier stock' }

export default function Inventory() {
  const [params, setParams] = useSearchParams()
  const [rows, setRows] = useState([])
  const [pagination, setPagination] = useState({ page: 1, perPage: 10, total: 0 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState(params.get('search') || '')
  const [adjusting, setAdjusting] = useState(null)
  const [historyItem, setHistoryItem] = useState(null)
  const [historyRows, setHistoryRows] = useState([])
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ mode: 'set', quantity: '', reason: '' })
  const { toast } = useToast()
  const queryString = params.toString()

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const next = new URLSearchParams(queryString)
      if (!next.has('page')) next.set('page', '1')
      const endpoint = next.get('stock_status') === 'low' ? inventoryApi.lowStock
        : next.get('stock_status') === 'out' ? inventoryApi.outOfStock : inventoryApi.list
      const res = await endpoint(Object.fromEntries(next))
      setRows(res.data.data)
      setPagination(res.data.meta.pagination)
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setLoading(false)
    }
  }, [queryString, toast])

  useEffect(() => { load() }, [load])

  const updateParam = (key, value) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    next.delete('page')
    setParams(next)
  }

  const openAdjust = (item) => {
    setAdjusting(item)
    setForm({ mode: 'set', quantity: String(item.availableStock), reason: '' })
  }

  const submitAdjust = async () => {
    if (!form.reason.trim()) { toast('Adjustment reason is required', 'error'); return }
    setBusy(true)
    try {
      const payload = form.mode === 'set'
        ? { available_stock: Number(form.quantity), reason: form.reason }
        : { quantity: Number(form.quantity), reason: form.reason }
      if (!Number.isInteger(payload.available_stock ?? payload.quantity)) throw new Error('Enter a whole number')
      const res = await inventoryApi.adjust(adjusting.id, payload)
      toast(res.data.message)
      setAdjusting(null)
      load()
    } catch (error) {
      toast(error.response?.data?.error?.message || error.message || 'Adjustment failed', 'error')
    } finally {
      setBusy(false)
    }
  }

  const openHistory = async (item) => {
    setHistoryItem(item)
    setHistoryRows([])
    try {
      const res = await inventoryApi.history(item.id)
      setHistoryRows(res.data.data)
    } catch (error) {
      toast(errorMessage(error), 'error')
    }
  }

  const lowCount = rows.filter((item) => item.stockStatus === 'low').length
  const outCount = rows.filter((item) => item.stockStatus === 'out').length
  const totalValue = rows.reduce((sum, item) => sum + item.inventoryValue, 0)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold tracking-tight text-navy">Inventory Management</h2>
          <p className="muted mt-1">Stock levels, adjustments and a complete transaction history.</p>
        </div>
        <Button variant="secondary" icon={RefreshCw} onClick={load}>Refresh</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Items on this page" value={num(rows.length)} sub={`${num(pagination.total)} matching records`} icon={Warehouse} />
        <StatCard label="Low / out of stock" value={num(lowCount + outCount)} sub={`${lowCount} low · ${outCount} out`} icon={AlertTriangle} tone="amber" />
        <StatCard label="Inventory value (page)" value={money(totalValue)} sub="At purchase cost" icon={ClipboardList} tone="violet" />
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <form onSubmit={(event) => { event.preventDefault(); updateParam('search', search.trim()) }} className="relative min-w-[220px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-9" placeholder="Search product or SKU…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </form>
          <div className="flex gap-1 rounded-[10px] border border-line bg-canvas p-1">
            {[['', 'All'], ['low', 'Low stock'], ['out', 'Out of stock']].map(([value, label]) => (
              <button key={label} onClick={() => updateParam('stock_status', value)}
                className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold transition ${(params.get('stock_status') || '') === value ? 'bg-white text-brand shadow-sm' : 'text-muted hover:text-navy'}`}>
                {label}
              </button>
            ))}
          </div>
          <select className="input !w-auto min-w-36" value={params.get('stock_type') || ''} onChange={(event) => updateParam('stock_type', event.target.value)}>
            <option value="">All stock types</option>
            <option value="physical">Physical shop</option>
            <option value="dropshipping">Dropshipping</option>
          </select>
        </div>

        {loading ? <LoadingBlock label="Loading inventory…" /> : rows.length === 0 ? (
          <EmptyState icon={PackageX} title="No inventory records found" description="Try another filter or add products to the catalogue." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead><tr>
                <th className="table-head">Product</th><th className="table-head">Category</th>
                <th className="table-head">Stock type</th><th className="table-head text-right">Available</th>
                <th className="table-head text-right">Reorder level</th><th className="table-head">Location</th>
                <th className="table-head text-right">Value</th><th className="table-head">Status</th>
                <th className="table-head text-right">Actions</th>
              </tr></thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="hover:bg-canvas/50">
                    <td className="table-cell">
                      <div className="flex items-center gap-3">
                        {item.imageUrl ? <img src={imageUrl(item.imageUrl)} alt="" className="h-9 w-9 rounded-lg border border-line object-cover" />
                          : <span className="grid h-9 w-9 place-items-center rounded-lg bg-canvas text-muted"><Warehouse size={15} /></span>}
                        <div><p className="font-semibold text-navy">{item.productName}</p><p className="font-mono text-[11px] text-muted">{item.sku}</p></div>
                      </div>
                    </td>
                    <td className="table-cell text-muted">{item.categoryName || '—'}</td>
                    <td className="table-cell"><Badge tone={item.stockType === 'physical' ? 'neutral' : 'info'}>{item.stockType === 'physical' ? 'Physical' : 'Dropshipping'}</Badge></td>
                    <td className="table-cell text-right font-bold">{item.stockType === 'dropshipping' ? '—' : num(item.availableStock)}</td>
                    <td className="table-cell text-right text-muted">{item.stockType === 'dropshipping' ? '—' : num(item.reorderLevel)}</td>
                    <td className="table-cell text-muted">{item.storeLocationName || '—'}</td>
                    <td className="table-cell text-right">{money(item.inventoryValue)}</td>
                    <td className="table-cell"><Badge tone={statusTone[item.stockStatus]} dot>{statusLabel[item.stockStatus]}</Badge></td>
                    <td className="table-cell">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openHistory(item)} className="rounded-lg p-2 text-muted hover:bg-sky-50 hover:text-sky-600" title="Adjustment history"><History size={15} /></button>
                        <button onClick={() => openAdjust(item)} disabled={item.stockType === 'dropshipping'} className="btn-primary !px-2.5 !py-1.5 !text-[11px]" title={item.stockType === 'dropshipping' ? 'Supplier-managed stock' : 'Adjust stock'}>
                          <Plus size={13} /> Adjust
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && rows.length > 0 && <Pagination page={pagination.page} perPage={pagination.perPage} total={pagination.total} onChange={(page) => {
          const next = new URLSearchParams(params)
          next.set('page', String(page))
          setParams(next)
        }} />}
      </Card>

      <Modal open={Boolean(adjusting)} onClose={() => setAdjusting(null)} title="Adjust stock" subtitle={adjusting?.productName}
        footer={<>
          <Button variant="secondary" onClick={() => setAdjusting(null)}>Cancel</Button>
          <Button loading={busy} onClick={submitAdjust}>Save adjustment</Button>
        </>}>
        <div className="space-y-4">
          <div className="rounded-[10px] bg-canvas p-3 text-[12px] text-muted">
            Current stock: <span className="font-bold text-navy">{num(adjusting?.availableStock || 0)}</span>
            {adjusting && <span> · Reorder at {num(adjusting.reorderLevel)}</span>}
          </div>
          <div className="flex gap-2">
            {['set', 'delta'].map((mode) => (
              <button key={mode} onClick={() => setForm((current) => ({ ...current, mode, quantity: mode === 'set' ? String(adjusting?.availableStock || 0) : '0' }))}
                className={`flex-1 rounded-[10px] border px-3 py-2 text-[12px] font-semibold ${form.mode === mode ? 'border-brand bg-brand-light text-brand-dark' : 'border-line text-muted'}`}>
                {mode === 'set' ? 'Set absolute stock' : 'Add / subtract quantity'}
              </button>
            ))}
          </div>
          <Field label={form.mode === 'set' ? 'New stock quantity' : 'Quantity change (use a negative number to reduce)'} required>
            <input className="input" type="number" step="1" value={form.quantity} onChange={(event) => setForm((current) => ({ ...current, quantity: event.target.value }))} />
          </Field>
          <Field label="Adjustment reason" required hint="Stored with previous stock, new stock, quantity changed, user and time.">
            <input className="input" value={form.reason} onChange={(event) => setForm((current) => ({ ...current, reason: event.target.value }))} placeholder="e.g. Stock received from supplier" />
          </Field>
        </div>
      </Modal>

      <Modal open={Boolean(historyItem)} onClose={() => setHistoryItem(null)} title="Stock adjustment history" subtitle={historyItem?.productName} size="lg"
        footer={<Button variant="secondary" onClick={() => setHistoryItem(null)}>Close</Button>}>
        {historyRows.length === 0 ? <EmptyState icon={History} title="No adjustments recorded" description="Stock changes will appear here." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px]">
              <thead><tr><th className="table-head">Date</th><th className="table-head">Previous</th><th className="table-head">New</th><th className="table-head">Change</th><th className="table-head">Reason</th><th className="table-head">User</th></tr></thead>
              <tbody>{historyRows.map((row) => (
                <tr key={row.id}>
                  <td className="table-cell text-muted">{dateTime(row.createdAt)}</td>
                  <td className="table-cell">{row.previousStock}</td>
                  <td className="table-cell">{row.updatedStock}</td>
                  <td className={`table-cell font-semibold ${row.quantityChanged > 0 ? 'text-brand' : 'text-rose-600'}`}>{row.quantityChanged > 0 ? '+' : ''}{row.quantityChanged}</td>
                  <td className="table-cell">{row.reason}</td>
                  <td className="table-cell text-muted">{row.updatedBy}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Modal>
    </div>
  )
}
