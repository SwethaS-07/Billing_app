import { Link } from 'react-router-dom'
import { Boxes } from 'lucide-react'
import { Button, Card } from '../components/ui'

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-canvas p-5">
      <Card className="max-w-md p-10 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-light text-brand"><Boxes size={26} /></span>
        <p className="mt-5 text-[32px] font-bold text-navy">404</p>
        <h1 className="text-[16px] font-semibold text-navy">Page not found</h1>
        <p className="muted mt-2">The page you requested does not exist in the admin panel.</p>
        <Link to="/dashboard" className="mt-6 inline-block"><Button>Go to dashboard</Button></Link>
      </Card>
    </div>
  )
}
