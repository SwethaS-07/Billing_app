import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, Boxes, ChevronRight, ClipboardList, FolderTree, LayoutDashboard,
  LogOut, Menu, PackagePlus, Search, Upload, X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { dashboardApi } from '../services/api'
import { Avatar } from '../components/ui'
import { num } from '../utils/format'

const navigation = [
  { group: 'Overview', items: [{ to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard }] },
  { group: 'Catalog', items: [
    { to: '/products', label: 'Products & Inventory', icon: Boxes },
    { to: '/categories', label: 'Categories', icon: FolderTree },
    { to: '/import', label: 'Import Products', icon: Upload },
  ] },
  { group: 'Operations', items: [{ to: '/inventory', label: 'Inventory Management', icon: ClipboardList }] },
]

const pageTitles = {
  '/dashboard': ['Dashboard', 'Your catalogue and inventory at a glance'],
  '/products': ['Products & Inventory', 'Manage products, pricing, visibility and stock'],
  '/products/add': ['Add Product', 'Create a new product in the catalogue'],
  '/categories': ['Categories', 'Organise products into categories and subcategories'],
  '/inventory': ['Inventory Management', 'Track stock levels, adjustments and history'],
  '/import': ['Import Products', 'Bulk create products from a CSV file'],
}

function Sidebar({ onNavigate, alerts }) {
  const { user, logout } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()

  const onLogout = async () => {
    await logout()
    toast('Signed out successfully')
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-full flex-col bg-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-white shadow-sm shadow-brand/25">
          <Boxes size={21} />
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-extrabold leading-tight tracking-tight text-navy">Arunijone</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-muted">Admin Panel</p>
        </div>
      </div>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 pb-4">
        {navigation.map((group) => (
          <div key={group.group}>
            <p className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{group.group}</p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to} to={item.to} end onClick={onNavigate}
                  className={({ isActive }) => `group flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px] font-medium transition ${isActive ? 'bg-brand-light text-brand-dark' : 'text-slate-600 hover:bg-canvas hover:text-navy'}`}
                >
                  {({ isActive }) => <>
                    <item.icon size={18} className={isActive ? 'text-brand' : 'text-slate-400 group-hover:text-slate-600'} />
                    <span className="flex-1">{item.label}</span>
                    {item.to === '/inventory' && alerts > 0 && (
                      <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">{alerts}</span>
                    )}
                  </>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-line p-3">
        <div className="rounded-[12px] bg-gradient-to-br from-brand to-emerald-700 p-4 text-white">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-200 opacity-70" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
            </span>
            <p className="text-[11px] font-semibold">Admin panel online</p>
          </div>
          <p className="mt-1.5 text-[11px] text-emerald-50/80">Visibility toggles only save preferences — external channels are not synced.</p>
          <button onClick={() => navigate('/products/add')} className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/15 py-2 text-[11px] font-semibold transition hover:bg-white/25">
            <PackagePlus size={13} /> Add new product
          </button>
        </div>
        <div className="mt-3 flex items-center gap-3 rounded-[10px] px-2 py-2">
          <Avatar name={user?.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[12px] font-semibold text-navy">{user?.name}</p>
            <p className="truncate text-[10px] text-muted">{user?.email}</p>
          </div>
          <button onClick={onLogout} className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-rose-600" title="Sign out" aria-label="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

export default function AdminLayout() {
  const [drawer, setDrawer] = useState(false)
  const [search, setSearch] = useState('')
  const [alerts, setAlerts] = useState(0)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => { setDrawer(false) }, [location.pathname])
  useEffect(() => {
    let active = true
    dashboardApi.summary()
      .then((res) => { if (active) setAlerts(Number(res.data.data.lowStock || 0) + Number(res.data.data.outOfStock || 0)) })
      .catch(() => {})
    return () => { active = false }
  }, [location.pathname])

  const path = location.pathname
  const [title, subtitle] = pageTitles[path] || (path.startsWith('/products/') ? ['Edit Product', 'Update product details'] : ['Arunijone', ''])
  const segments = path.split('/').filter(Boolean)

  const onSearch = (event) => {
    event.preventDefault()
    const value = search.trim()
    if (value) navigate(`/products?search=${encodeURIComponent(value)}`)
    setSearch('')
  }

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] border-r border-line lg:block">
        <Sidebar alerts={alerts} />
      </aside>

      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" onMouseDown={() => setDrawer(false)}>
          <div className="absolute inset-0 bg-navy/40 backdrop-blur-[1px]" />
          <aside className="animate-slide-in absolute inset-y-0 left-0 w-[270px] shadow-2xl" onMouseDown={(event) => event.stopPropagation()}>
            <button onClick={() => setDrawer(false)} className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-muted hover:bg-canvas" aria-label="Close menu"><X size={18} /></button>
            <Sidebar alerts={alerts} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[252px]">
        <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button className="rounded-lg p-2 text-muted hover:bg-canvas lg:hidden" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={20} /></button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[17px] font-bold tracking-tight text-navy">{title}</h1>
              <p className="hidden truncate text-[11px] text-muted sm:block">{subtitle}</p>
            </div>

            <form onSubmit={onSearch} className="hidden w-64 items-center gap-2 rounded-[10px] border border-line bg-canvas px-3 py-2 md:flex">
              <Search size={16} className="text-muted" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, SKU, barcode…" className="w-full bg-transparent text-[12px] text-navy outline-none placeholder:text-slate-400" />
            </form>

            <NavLink to="/inventory?stock_status=low" className="relative rounded-[10px] border border-line bg-white p-2.5 text-muted transition hover:bg-canvas" title="Low stock alerts" aria-label="Low stock alerts">
              <Bell size={18} />
              {alerts > 0 && <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">{alerts > 99 ? '99+' : num(alerts)}</span>}
            </NavLink>
            <Avatar name="Arunijone Owner" size={36} />
          </div>
          <div className="flex items-center gap-1.5 border-t border-line px-4 py-2 text-[11px] text-muted sm:px-6">
            <NavLink to="/dashboard" className="hover:text-brand">Home</NavLink>
            {segments.map((segment, index) => (
              <span key={segment} className="flex items-center gap-1.5">
                <ChevronRight size={12} />
                <span className={index === segments.length - 1 ? 'font-semibold text-navy' : 'capitalize'}>
                  {segment === 'add' ? 'Add Product' : segment.replace(/-/g, ' ')}
                </span>
              </span>
            ))}
          </div>
        </header>

        <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8"><Outlet /></main>
      </div>
    </div>
  )
}
