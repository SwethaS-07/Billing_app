import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, Boxes, CircleDollarSign, Globe2, PackageCheck,
  PackageX, RefreshCw, TrendingUp, Wallet,
} from 'lucide-react'
import { dashboardApi, errorMessage } from '../services/api'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, EmptyState, LoadingBlock, SectionHeader, StatCard } from '../components/ui'
import { compactMoney, date, dateTime, imageUrl, money, num } from '../utils/format'

function Thumb({ src, name }) {
  return src
    ? <img src={imageUrl(src)} alt={name} className="h-9 w-9 rounded-lg border border-line object-cover" />
    : <span className="grid h-9 w-9 place-items-center rounded-lg bg-canvas text-muted"><Boxes size={16} /></span>
}

export default function Dashboard() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [summary, setSummary] = useState(null)
  const [stats, setStats] = useState(null)
  const [activity, setActivity] = useState(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [s, i, a] = await Promise.all([
        dashboardApi.summary(), dashboardApi.inventoryStats(), dashboardApi.recentActivity(),
      ])
      setSummary(s.data.data)
      setStats(i.data.data)
      setActivity(a.data.data)
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { load() }, [load])

  if (loading) return <Card><LoadingBlock label="Loading dashboard from MySQL…" /></Card>
  if (!summary) return <Card><EmptyState title="Could not load dashboard" description="Check the backend connection and try again." action={<Button onClick={() => load()}>Retry</Button>} /></Card>

  const maxCategory = Math.max(1, ...(stats?.byCategory || []).map((item) => item.value))
  const maxMonth = Math.max(1, ...(stats?.byMonth || []).map((item) => item.products))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold tracking-tight text-navy">Dashboard overview</h2>
          <p className="muted mt-1">Live figures calculated from your product and inventory records.</p>
        </div>
        <Button variant="secondary" icon={RefreshCw} onClick={() => load(true)}>Refresh</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Products" value={num(summary.totalProducts)} sub={`${summary.activeProducts} active · ${summary.inactiveProducts} inactive`} icon={Boxes} onClick={() => navigate('/products')} />
        <StatCard label="Website Listings" value={num(summary.websiteListings)} sub={`${summary.posListings} enabled for Flutter POS`} icon={Globe2} tone="sky" />
        <StatCard label="Low Stock Alerts" value={num(summary.lowStock + summary.outOfStock)} sub={`${summary.lowStock} low · ${summary.outOfStock} out of stock`} icon={AlertTriangle} tone="amber" onClick={() => navigate('/inventory?stock_status=low')} />
        <StatCard label="Total Stock Value" value={compactMoney(summary.totalStockValue)} sub="At purchase cost · physical stock only" icon={CircleDollarSign} tone="violet" />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <SectionHeader title="Product statistics" subtitle="Catalogue composition across your store"
            action={<Badge tone="success" dot>{num(summary.activeProducts)} active</Badge>} />
          <div className="grid gap-3 px-5 pb-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Physical shop', summary.physicalProducts, PackageCheck, 'brand'],
              ['Dropshipping', summary.dropshippingProducts, TrendingUp, 'sky'],
              ['Featured', summary.featuredProducts, Boxes, 'violet'],
              ['Active categories', summary.activeCategories, Boxes, 'amber'],
            ].map(([label, value, Icon, tone]) => (
              <div key={label} className="rounded-[10px] border border-line bg-canvas p-4">
                <Icon size={17} className="text-brand" />
                <p className="mt-3 text-[20px] font-bold text-navy">{num(value)}</p>
                <p className="text-[11px] text-muted">{label}</p>
                <span className="sr-only">{tone}</span>
              </div>
            ))}
          </div>
          <div className="border-t border-line px-5 py-4">
            <p className="mb-3 text-[12px] font-semibold text-navy">New products in the last 6 months</p>
            <div className="flex h-24 items-end gap-3">
              {(stats?.byMonth || []).length === 0 && <p className="muted">No products created yet.</p>}
              {(stats?.byMonth || []).map((item) => (
                <div key={item.month} className="group flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[10px] font-bold text-navy">{item.products}</span>
                  <div className="w-full max-w-12 rounded-t-md bg-brand/80 transition group-hover:bg-brand" style={{ height: `${Math.max(6, (item.products / maxMonth) * 70)}px` }} />
                  <span className="text-[10px] text-muted">{item.month.slice(5)}/{item.month.slice(2, 4)}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card>
          <SectionHeader title="Inventory value by category" subtitle="Physical stock valued at purchase cost" />
          <div className="space-y-4 px-5 pb-5">
            {(stats?.byCategory || []).slice(0, 7).map((item) => (
              <div key={item.name}>
                <div className="mb-1.5 flex items-center justify-between text-[12px]">
                  <span className="font-medium text-navy">{item.name}</span>
                  <span className="font-semibold text-muted">{money(item.value)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-canvas">
                  <div className="h-full rounded-full bg-brand" style={{ width: `${(item.value / maxCategory) * 100}%` }} />
                </div>
              </div>
            ))}
            {!stats?.byCategory?.length && <p className="muted">No category data available.</p>}
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <SectionHeader title="Recent product updates" subtitle="Latest catalogue changes"
            action={<Link to="/products" className="link flex items-center gap-1 text-[12px]">View all <ArrowRight size={13} /></Link>} />
          <div className="divide-y divide-line border-t border-line">
            {(activity?.recentProducts || []).map((item) => (
              <Link key={item.id} to={`/products/${item.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-canvas/70">
                <Thumb src={item.image_url} name={item.product_name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-semibold text-navy">{item.product_name}</p>
                  <p className="text-[11px] text-muted">{item.sku} · Updated {dateTime(item.updated_at)}</p>
                </div>
                <Badge tone={item.status === 'active' ? 'success' : 'neutral'}>{item.status}</Badge>
              </Link>
            ))}
            {!activity?.recentProducts?.length && <EmptyState title="No products yet" description="Add your first product to see updates here." />}
          </div>
        </Card>

        <Card>
          <SectionHeader title="Stock alerts" subtitle="Items that need your attention"
            action={<Link to="/inventory" className="link flex items-center gap-1 text-[12px]">Manage stock <ArrowRight size={13} /></Link>} />
          <div className="grid gap-0 divide-y divide-line border-t border-line sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <div>
              <div className="flex items-center gap-2 border-b border-line px-5 py-3 text-[12px] font-semibold text-amber-600">
                <AlertTriangle size={14} /> Low stock ({(activity?.lowStock || []).length})
              </div>
              {(activity?.lowStock || []).slice(0, 4).map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-5 py-2.5">
                  <Thumb src={item.image_url} name={item.product_name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-navy">{item.product_name}</p>
                    <p className="text-[11px] text-muted">{item.available_stock} left · reorder at {item.reorder_level}</p>
                  </div>
                </div>
              ))}
              {!activity?.lowStock?.length && <p className="px-5 py-4 text-[12px] text-muted">No low-stock items.</p>}
            </div>
            <div>
              <div className="flex items-center gap-2 border-b border-line px-5 py-3 text-[12px] font-semibold text-rose-600">
                <PackageX size={14} /> Out of stock ({(activity?.outOfStock || []).length})
              </div>
              {(activity?.outOfStock || []).slice(0, 4).map((item) => (
                <div key={item.id} className="flex items-center gap-3 px-5 py-2.5">
                  <Thumb src={item.image_url} name={item.product_name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-medium text-navy">{item.product_name}</p>
                    <p className="text-[11px] text-muted">{item.sku}</p>
                  </div>
                </div>
              ))}
              {!activity?.outOfStock?.length && <p className="px-5 py-4 text-[12px] text-muted">No out-of-stock items.</p>}
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <SectionHeader title="Inventory activity" subtitle="Most recent stock adjustments recorded in MySQL" icon={Wallet} />
        <div className="overflow-x-auto border-t border-line">
          <table className="w-full min-w-[720px]">
            <thead className="bg-slate-50/70"><tr>
              <th className="table-head">Product</th><th className="table-head">Reason</th>
              <th className="table-head">Change</th><th className="table-head">Stock</th>
              <th className="table-head">Updated by</th><th className="table-head">Date</th>
            </tr></thead>
            <tbody>
              {(activity?.transactions || []).map((row) => (
                <tr key={row.id}>
                  <td className="table-cell font-medium">{row.product_name}<span className="block text-[11px] text-muted">{row.sku}</span></td>
                  <td className="table-cell text-muted">{row.reason}</td>
                  <td className={`table-cell font-semibold ${row.quantity_changed > 0 ? 'text-brand' : 'text-rose-600'}`}>
                    {row.quantity_changed > 0 ? '+' : ''}{row.quantity_changed}
                  </td>
                  <td className="table-cell">{row.previous_stock} → {row.updated_stock}</td>
                  <td className="table-cell text-muted">{row.admin_name || '—'}</td>
                  <td className="table-cell text-muted">{date(row.created_at)}</td>
                </tr>
              ))}
              {!activity?.transactions?.length && <tr><td colSpan={6}><EmptyState title="No stock activity yet" description="Adjustments will appear here automatically." /></td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
