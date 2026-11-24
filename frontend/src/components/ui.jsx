import { useEffect } from 'react'
import {
  AlertCircle, Check, CheckCircle2, ChevronLeft, ChevronRight, Info, Loader2,
  PackageOpen, X,
} from 'lucide-react'
import { useToast } from '../context/ToastContext'
import { initials, num } from '../utils/format'

export function Button({ variant = 'primary', size = 'md', loading = false, icon: Icon, children, className = '', ...props }) {
  const sizes = { sm: '!px-3 !py-1.5 !text-[12px]', md: '', lg: '!px-5 !py-3 !text-[14px]' }
  return (
    <button className={`btn-${variant} ${sizes[size]} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading ? <Loader2 size={15} className="animate-spin" /> : Icon ? <Icon size={15} /> : null}
      {children}
    </button>
  )
}

export function Card({ children, className = '' }) {
  return <section className={`card ${className}`}>{children}</section>
}

export function SectionHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 px-5 py-4 ${className}`}>
      <div>
        <h3 className="section-title">{title}</h3>
        {subtitle && <p className="muted mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

const tones = {
  success: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  info: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  warning: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  danger: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-500/20',
}

export function Badge({ tone = 'neutral', children, dot = false, className = '' }) {
  return (
    <span className={`chip ring-1 ring-inset ${tones[tone] || tones.neutral} ${className}`}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  )
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (event) => { if (event.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy/45 p-4 backdrop-blur-[2px] sm:p-8" onMouseDown={onClose}>
      <div
        className={`animate-modal my-auto w-full ${widths[size]} rounded-[14px] bg-white shadow-2xl ring-1 ring-line`}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog" aria-modal="true" aria-label={title}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div>
            <h2 className="text-[17px] font-bold text-navy">{title}</h2>
            {subtitle && <p className="muted mt-0.5">{subtitle}</p>}
          </div>
          <button className="rounded-lg p-1.5 text-muted transition hover:bg-canvas hover:text-navy" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[calc(100vh-230px)] overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex items-center justify-end gap-2 border-t border-line bg-slate-50/70 px-6 py-4">{footer}</div>}
      </div>
    </div>
  )
}

export function ConfirmDialog({ open, onClose, onConfirm, title = 'Are you sure?', description, confirmLabel = 'Delete', danger = true, loading = false }) {
  return (
    <Modal
      open={open} onClose={onClose} title={title} size="sm"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>{confirmLabel}</Button>
      </>}
    >
      <p className="muted leading-relaxed">{description}</p>
    </Modal>
  )
}

export function Field({ label, hint, required, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}{required && <span className="ml-0.5 text-rose-500">*</span>}</span>}
      {children}
      {error ? <span className="mt-1 block text-[11px] font-medium text-rose-600">{error}</span>
        : hint ? <span className="mt-1 block text-[11px] text-muted">{hint}</span> : null}
    </label>
  )
}

export function Toggle({ checked, onChange, label, description, disabled = false }) {
  return (
    <label className={`flex items-start gap-3 rounded-[10px] border border-line p-3.5 transition ${checked ? 'border-brand/40 bg-brand-light/40' : 'bg-white'} ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <button
        type="button" role="switch" aria-checked={checked} disabled={disabled}
        onClick={() => !disabled && onChange(!checked)}
        className={`mt-0.5 h-5 w-9 shrink-0 rounded-full p-0.5 transition ${checked ? 'bg-brand' : 'bg-slate-300'}`}
      >
        <span className={`block h-4 w-4 rounded-full bg-white shadow transition ${checked ? 'translate-x-4' : ''}`} />
      </button>
      <span>
        <span className="block text-[13px] font-semibold text-navy">{label}</span>
        {description && <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{description}</span>}
      </span>
    </label>
  )
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'brand', onClick }) {
  const tones = {
    brand: 'bg-brand-light text-brand', amber: 'bg-amber-50 text-amber-600',
    sky: 'bg-sky-50 text-sky-600', rose: 'bg-rose-50 text-rose-600',
    violet: 'bg-violet-50 text-violet-600',
  }
  const Wrapper = onClick ? 'button' : 'div'
  return (
    <Wrapper onClick={onClick} className={`card p-5 text-left transition ${onClick ? 'cursor-pointer hover:border-brand/40 hover:shadow-md' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-medium text-muted">{label}</p>
          <p className="mt-2 truncate text-[26px] font-bold leading-none tracking-[-0.03em] text-navy">{value}</p>
        </div>
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tones[tone] || tones.brand}`}>
          {Icon && <Icon size={19} />}
        </span>
      </div>
      {sub && <p className="mt-4 truncate text-[11px] text-muted">{sub}</p>}
    </Wrapper>
  )
}

export function EmptyState({ icon: Icon = PackageOpen, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-canvas text-muted"><Icon size={24} /></span>
      <h3 className="mt-4 text-[15px] font-semibold text-navy">{title}</h3>
      {description && <p className="muted mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function Pagination({ page, perPage, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / perPage))
  const from = total === 0 ? 0 : (page - 1) * perPage + 1
  const to = Math.min(page * perPage, total)
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5">
      <p className="text-[12px] text-muted">
        Showing <span className="font-semibold text-navy">{from}–{to}</span> of <span className="font-semibold text-navy">{num(total)}</span>
      </p>
      <div className="flex items-center gap-1">
        <button className="btn-ghost !px-2 !py-2" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
        {Array.from({ length: Math.min(pages, 5) }, (_, i) => {
          let p = i + 1
          if (pages > 5) {
            if (page > 3) p = page - 2 + i
            if (p > pages) p = pages - (4 - i)
          }
          return (
            <button key={p} onClick={() => onChange(p)}
              className={`h-8 min-w-8 rounded-lg px-2 text-[12px] font-semibold transition ${p === page ? 'bg-brand text-white' : 'text-muted hover:bg-canvas'}`}
            >{p}</button>
          )
        })}
        <button className="btn-ghost !px-2 !py-2" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
      </div>
    </div>
  )
}

export function Avatar({ name, size = 36 }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-full bg-navy text-[11px] font-bold text-white" style={{ width: size, height: size }}>
      {initials(name)}
    </span>
  )
}

export function LoadingBlock({ label = 'Loading…' }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-[13px] text-muted">
      <Loader2 size={16} className="animate-spin" /> {label}
    </div>
  )
}

export function ToastHost() {
  const { toasts, dismiss } = useToast()
  const icons = { success: CheckCircle2, info: Info, warning: AlertCircle, error: AlertCircle }
  const styles = {
    success: 'bg-navy text-white', info: 'bg-sky-600 text-white',
    warning: 'bg-amber-500 text-white', error: 'bg-rose-600 text-white',
  }
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-[min(360px,calc(100vw-40px))] flex-col gap-2">
      {toasts.map((item) => {
        const Icon = icons[item.tone] || Check
        return (
          <div key={item.id} className={`animate-toast pointer-events-auto flex items-center gap-3 rounded-xl px-4 py-3 shadow-lg ${styles[item.tone] || styles.success}`}>
            <Icon size={16} />
            <span className="flex-1 text-[13px] font-medium">{item.message}</span>
            <button onClick={() => dismiss(item.id)} className="opacity-70 hover:opacity-100" aria-label="Dismiss"><X size={14} /></button>
          </div>
        )
      })}
    </div>
  )
}
