import { useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Boxes, Eye, EyeOff, KeyRound, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api, { authApi, errorMessage } from '../services/api'
import { Button, Field, Modal } from '../components/ui'

export default function Login() {
  const { isAuthenticated, loading, login } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState(location.state?.email || '')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [apiOnline, setApiOnline] = useState(null)
  const [registration, setRegistration] = useState(null)

  useEffect(() => {
    let active = true
    api.get('/health')
      .then(() => { if (active) setApiOnline(true) })
      .catch(() => { if (active) setApiOnline(false) })
    authApi.registrationStatus()
      .then((res) => { if (active) setRegistration(res.data.data) })
      .catch(() => {})
    return () => { active = false }
  }, [location.state, toast])

  if (!loading && isAuthenticated) return <Navigate to="/dashboard" replace />

  const onSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      const user = await login(email, password, remember)
      toast(`Welcome back, ${user.name.split(' ')[0]}`)
      navigate('/dashboard', { replace: true })
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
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
          <h1 className="text-4xl font-bold leading-tight tracking-tight">Your store, organised in one place.</h1>
          <p className="mt-5 text-[15px] leading-relaxed text-emerald-50/85">
            Manage products, categories, pricing and inventory with accurate records and full control over sales channel visibility.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4">
            {['Product catalog', 'Inventory history', 'Category tree', 'CSV import'].map((item) => (
              <div key={item} className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-[13px] font-medium backdrop-blur-sm">
                <ShieldCheck size={16} /> {item}
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-[11px] text-emerald-50/70">© {new Date().getFullYear()} Arunijone. Internal use only.</p>
      </div>

      <div className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-[420px]">
          <div className="mb-8 lg:hidden">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand text-white"><Boxes size={23} /></span>
          </div>
          <h2 className="text-[26px] font-bold tracking-tight text-navy">Sign in to your account</h2>
          <p className="muted mt-2">Use your administrator credentials to continue.</p>

          {apiOnline === false && (
            <div className="mt-5 flex gap-3 rounded-[10px] border border-amber-200 bg-amber-50 p-4 text-[12px] leading-relaxed text-amber-900">
              <ShieldCheck size={17} className="mt-0.5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Backend API is offline</p>
                <p className="mt-1">Start the API with <code className="rounded bg-white/70 px-1">npm run dev --prefix backend</code>, then configure <code className="rounded bg-white/70 px-1">backend/.env</code> and run the MySQL migration/seed. Sign-in will work once the API is available.</p>
              </div>
            </div>
          )}

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <Field label="Email address" required>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input className="input !pl-10" type="email" autoComplete="username" placeholder="admin@arunijone.in"
                  value={email} onChange={(event) => setEmail(event.target.value)} required />
              </div>
            </Field>
            <Field label="Password" required>
              <div className="relative">
                <LockKeyhole size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
                <input className="input !pl-10 !pr-11" type={visible ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password"
                  value={password} onChange={(event) => setPassword(event.target.value)} required />
                <button type="button" onClick={() => setVisible(!visible)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy" aria-label={visible ? 'Hide password' : 'Show password'}>
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </Field>

            <div className="flex items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-[12px] font-medium text-muted">
                <input type="checkbox" className="h-4 w-4 accent-brand" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
                Remember me
              </label>
              <button type="button" onClick={() => setForgot(true)} className="text-[12px] font-semibold text-brand hover:underline">Forgot password?</button>
            </div>

            <Button type="submit" size="lg" className="w-full" loading={busy}>Sign in</Button>
            {registration?.allowed !== false && (
              <p className="text-center text-[12px] text-muted">
                New to Arunijone?{' '}
                <button type="button" onClick={() => navigate('/register')} className="font-semibold text-brand hover:underline">
                  Create admin account
                </button>
              </p>
            )}
          </form>

          <div className="mt-8 rounded-[10px] border border-line bg-canvas p-4 text-[11px] leading-relaxed text-muted">
            <strong className="text-navy">Seeded demo login:</strong> admin@arunijone.in / Admin@123 <br />
            (only enabled after running <code>npm run seed</code> in the backend. If you created your own admin, use those credentials instead.)
          </div>
        </div>
      </div>

      <Modal open={forgot} onClose={() => setForgot(false)} size="sm" title="Reset your password"
        footer={<Button variant="secondary" onClick={() => setForgot(false)}>Close</Button>}>
        <div className="flex gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-light text-brand"><KeyRound size={18} /></span>
          <div>
            <p className="text-[13px] leading-relaxed text-navy">
              Password resets must be performed by a super administrator. Ask them to run
              <code className="mx-1 rounded bg-canvas px-1 py-0.5 text-[11px]">npm run seed:admin -- "Name" "email" "new-password"</code>
              in the backend folder, then sign in with the new password.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  )
}
