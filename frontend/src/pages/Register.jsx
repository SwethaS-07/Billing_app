import { useEffect, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, Boxes, Eye, EyeOff, KeyRound, LockKeyhole, Mail, UserPlus } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { authApi, errorMessage } from '../services/api'
import { Button, Field, LoadingBlock } from '../components/ui'

export default function Register() {
  const { isAuthenticated, loading: authLoading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [status, setStatus] = useState(null)
  const [form, setForm] = useState({
    name: '', email: location.state?.email || '', password: '', confirmPassword: '', registrationKey: '',
  })
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    authApi.registrationStatus()
      .then((res) => { if (active) setStatus(res.data.data) })
      .catch(() => {
        if (active) setStatus({ allowed: false, inviteRequired: false, adminCount: 0, offline: true })
      })
    return () => { active = false }
  }, [toast])

  if (!authLoading && isAuthenticated) return <Navigate to="/dashboard" replace />

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      const res = await authApi.register(form)
      toast(res.data.message || 'Account created. Sign in to continue.')
      navigate('/login', { replace: true, state: { email: form.email, registered: true } })
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1fr_1.05fr]">
      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[440px]">
          <Link to="/login" className="mb-6 inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted hover:text-brand">
            <ArrowLeft size={14} /> Back to sign in
          </Link>
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white lg:hidden"><UserPlus size={22} /></span>
          <h2 className="mt-4 text-[26px] font-bold tracking-tight text-navy">Create admin account</h2>
          <p className="muted mt-2">
            {status?.inviteRequired
              ? 'Enter your administrator invite key to create an account.'
              : 'Set up the first administrator account for your Arunijone admin panel.'}
          </p>

          {status === null ? <div className="mt-8"><LoadingBlock label="Checking registration availability…" /></div> : !status.allowed && !status.offline ? (
            <div className="mt-8 rounded-[10px] border border-amber-200 bg-amber-50 p-5 text-[13px] leading-relaxed text-amber-900">
              <p className="font-semibold">Registration is closed</p>
              <p className="mt-2">An administrator account already exists. Ask a super administrator to create your account, or configure <code className="rounded bg-white/70 px-1">ADMIN_REGISTRATION_KEY</code> in the backend to enable invite-based registration.</p>
              <Link to="/login" className="mt-4 inline-block font-semibold text-brand hover:underline">Return to sign in</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-8 space-y-4">
              {status.offline && (
                <div className="flex gap-2 rounded-[10px] border border-amber-200 bg-amber-50 p-3 text-[12px] leading-relaxed text-amber-900">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
                  <span>Backend API is unavailable. Start it with <code className="rounded bg-white/70 px-1">npm run dev --prefix backend</code> and configure <code className="rounded bg-white/70 px-1">backend/.env</code> before submitting.</span>
                </div>
              )}
              <Field label="Full name" required>
                <input className="input" autoComplete="name" value={form.name} onChange={(event) => set('name', event.target.value)} placeholder="Arunijone Owner" required />
              </Field>
              <Field label="Email address" required>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                  <input className="input !pl-10" type="email" autoComplete="email" value={form.email} onChange={(event) => set('email', event.target.value)} placeholder="admin@arunijone.in" required />
                </div>
              </Field>
              <Field label="Password" required hint="At least 8 characters, including a letter and a number.">
                <div className="relative">
                  <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                  <input className="input !pl-10 !pr-11" type={visible ? 'text' : 'password'} autoComplete="new-password" value={form.password} onChange={(event) => set('password', event.target.value)} required />
                  <button type="button" onClick={() => setVisible(!visible)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy" aria-label={visible ? 'Hide password' : 'Show password'}>
                    {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </Field>
              <Field label="Confirm password" required>
                <input className="input" type={visible ? 'text' : 'password'} autoComplete="new-password" value={form.confirmPassword} onChange={(event) => set('confirmPassword', event.target.value)} required />
              </Field>
              {status.inviteRequired && (
                <Field label="Registration key" required>
                  <div className="relative">
                    <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                    <input className="input !pl-10" value={form.registrationKey} onChange={(event) => set('registrationKey', event.target.value)} placeholder="Enter invite key" required />
                  </div>
                </Field>
              )}
              <Button type="submit" size="lg" className="w-full" loading={busy} icon={UserPlus}>Create account</Button>
              <p className="text-center text-[12px] text-muted">
                Already have an account? <Link to="/login" className="font-semibold text-brand hover:underline">Sign in</Link>
              </p>
            </form>
          )}
        </div>
      </div>

      <div className="relative hidden overflow-hidden bg-brand p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/5" />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-white/5" />
        <div className="relative flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/15"><Boxes size={23} /></span>
          <div>
            <p className="text-lg font-extrabold tracking-tight">Arunijone</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-50/80">Admin Panel</p>
          </div>
        </div>
        <div className="relative max-w-lg">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">Set up your store administration.</h1>
          <p className="mt-5 text-[15px] leading-relaxed text-emerald-50/85">
            The first account created becomes the super administrator. Additional accounts can be enabled with a server-side invite key.
          </p>
        </div>
        <p className="relative text-[11px] text-emerald-50/70">© {new Date().getFullYear()} Arunijone. Internal use only.</p>
      </div>
    </div>
  )
}
