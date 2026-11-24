import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload } from 'lucide-react'
import { downloadBlob, errorMessage, productsApi } from '../services/api'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, SectionHeader } from '../components/ui'

export default function ImportProducts() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)

  const downloadTemplate = async () => {
    try {
      const res = await productsApi.template()
      downloadBlob(res.data, 'arunijone-products-template.csv')
      toast('Template downloaded')
    } catch (error) {
      toast(errorMessage(error), 'error')
    }
  }

  const validateFile = (selected) => {
    if (!selected) return false
    if (!selected.name.toLowerCase().endsWith('.csv')) {
      toast('Only CSV files are accepted', 'error')
      return false
    }
    if (selected.size > 10 * 1024 * 1024) {
      toast('CSV file must be smaller than 10 MB', 'error')
      return false
    }
    return true
  }

  const onSelect = async (event) => {
    const selected = event.target.files?.[0]
    if (!validateFile(selected)) { event.target.value = ''; return }
    setFile(selected)
    setPreview(null)
    setResult(null)
    setBusy(true)
    try {
      const res = await productsApi.import(selected, false)
      setPreview(res.data.data)
      toast(res.data.message)
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  const confirm = async () => {
    if (!file || !preview) return
    setBusy(true)
    try {
      const res = await productsApi.import(file, true)
      setResult(res.data.data)
      toast(res.data.message)
      setPreview(null)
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
          <h2 className="text-[20px] font-bold tracking-tight text-navy">Import Products</h2>
          <p className="muted mt-1">Validate and preview rows before writing them to MySQL.</p>
        </div>
        <Button variant="secondary" icon={Download} onClick={downloadTemplate}>Download sample CSV</Button>
      </div>

      <Card>
        <SectionHeader title="1. Choose a CSV file" subtitle="Columns: product_name, sku, barcode, category, selling_price, mrp, stock_type, available_stock, and more" />
        <div className="border-t border-line p-5">
          <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-[12px] border-2 border-dashed border-line bg-canvas px-5 py-10 text-center transition hover:border-brand hover:bg-brand-light/30">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-brand shadow-sm"><FileSpreadsheet size={23} /></span>
            <span className="text-[13px] font-semibold text-navy">{file ? file.name : 'Click to choose a CSV file'}</span>
            <span className="muted text-[11px]">Duplicates are checked against existing SKUs and barcodes</span>
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={onSelect} />
          </label>
          {busy && <p className="mt-3 flex items-center gap-2 text-[12px] text-muted"><span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-brand" /> Processing…</p>}
        </div>
      </Card>

      {result && (
        <Card className="border-brand/40 bg-brand-light/30 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 size={22} className="text-brand" />
              <div><p className="text-[14px] font-bold text-navy">{result.created} products imported</p><p className="muted text-[12px]">Records, inventory rows and opening-stock history were written in a transaction.</p></div>
            </div>
            <Button icon={Upload} onClick={() => navigate('/products')}>View products</Button>
          </div>
        </Card>
      )}

      {preview && (
        <Card>
          <SectionHeader
            title="2. Preview & confirm"
            subtitle={`${preview.total} rows · ${preview.validCount} valid · ${preview.errorCount} with errors`}
            action={<div className="flex gap-2">
              <Button variant="secondary" onClick={() => { setPreview(null); setFile(null) }}>Cancel</Button>
              <Button loading={busy} disabled={preview.errorCount > 0 || preview.validCount === 0} onClick={confirm}>Confirm import ({preview.validCount})</Button>
            </div>}
          />
          <div className="overflow-x-auto border-t border-line">
            <table className="w-full min-w-[620px]">
              <thead><tr><th className="table-head">CSV row</th><th className="table-head">Product name</th><th className="table-head">SKU</th><th className="table-head">Validation</th></tr></thead>
              <tbody>{preview.rows.map((row) => (
                <tr key={row.row}>
                  <td className="table-cell text-muted">{row.row}</td>
                  <td className="table-cell font-medium">{row.productName || <span className="text-rose-600">Missing</span>}</td>
                  <td className="table-cell font-mono text-[12px]">{row.sku || '—'}</td>
                  <td className="table-cell">
                    {row.errors.length === 0 ? <Badge tone="success" dot>Ready</Badge> : (
                      <span className="flex flex-wrap items-center gap-1 text-[12px] text-rose-600">
                        <AlertCircle size={13} /> {row.errors.join(' · ')}
                      </span>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          {preview.errorCount > 0 && <p className="muted border-t border-line px-5 py-3 text-[11px]">Fix all validation errors in the CSV and upload it again before importing.</p>}
        </Card>
      )}
    </div>
  )
}
