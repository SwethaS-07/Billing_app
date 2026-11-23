import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Boxes, CircleDollarSign, Edit3, Globe2, ImagePlus, Package,
  ShieldCheck, Store, Trash2, Truck, X,
} from 'lucide-react'
import { errorMessage, productsApi, toFormData } from '../services/api'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, ConfirmDialog, LoadingBlock, SectionHeader } from '../components/ui'
import { dateTime, imageUrl, money, num } from '../utils/format'

function Row({ label, value }) {
  return <div className="flex items-start justify-between gap-4 border-b border-line py-2.5 last:border-0"><span className="text-[12px] text-muted">{label}</span><span className="text-right text-[13px] font-medium text-navy">{value ?? '—'}</span></div>
}

export default function ProductView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(true)
  const [activeImage, setActiveImage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [removeImage, setRemoveImage] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await productsApi.get(id)
      setProduct(res.data.data)
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setLoading(false)
    }
  }, [id, toast])

  useEffect(() => { load() }, [load])

  const upload = async (event) => {
    const files = Array.from(event.target.files || [])
    if (!files.length) return
    setBusy(true)
    try {
      await productsApi.addImages(id, files)
      toast('Images uploaded')
      load()
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setBusy(false)
      event.target.value = ''
    }
  }

  const deleteProduct = async () => {
    setBusy(true)
    try {
      const res = await productsApi.remove(id)
      toast(res.data.message || 'Product deleted')
      navigate('/products')
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setBusy(false)
      setConfirmDelete(false)
    }
  }

  const deleteImage = async () => {
    if (!removeImage) return
    setBusy(true)
    try {
      await productsApi.deleteImage(id, removeImage.id)
      toast('Image removed')
      setActiveImage(0)
      setRemoveImage(null)
      load()
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <Card><LoadingBlock label="Loading product…" /></Card>
  if (!product) return <Card><SectionHeader title="Product not found" action={<Button onClick={() => navigate('/products')}>Back to products</Button>} /></Card>

  const images = product.images || []
  const current = images[activeImage]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button onClick={() => navigate('/products')} className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-muted hover:text-brand"><ArrowLeft size={14} /> Back to products</button>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[20px] font-bold tracking-tight text-navy">{product.productName}</h2>
            <Badge tone={product.status === 'active' ? 'success' : 'neutral'} dot>{product.status}</Badge>
            {product.isFeatured && <Badge tone="violet">Featured</Badge>}
          </div>
          <p className="muted mt-1">{product.sku} · {product.categoryName || 'No category'} {product.subcategoryName ? `› ${product.subcategoryName}` : ''}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={Trash2} onClick={() => setConfirmDelete(true)}>Delete</Button>
          <Button icon={Edit3} onClick={() => navigate(`/products/${id}/edit`)}>Edit Product</Button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_1fr]">
        <Card>
          <SectionHeader title="Product images" subtitle={`${images.length} image(s) stored in the product_images table`} />
          <div className="border-t border-line p-5">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-[10px] border border-line bg-canvas">
              {current ? <img src={imageUrl(current.image_url)} alt={product.productName} className="h-full w-full object-contain" />
                : <div className="grid h-full place-items-center text-muted"><Boxes size={42} /></div>}
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {images.map((image, index) => (
                <div key={image.id} className={`relative h-16 w-16 overflow-hidden rounded-lg border-2 ${index === activeImage ? 'border-brand' : 'border-line'}`}>
                  <button onClick={() => setActiveImage(index)} className="h-full w-full" aria-label={`View image ${index + 1}`}>
                    <img src={imageUrl(image.image_url)} alt="" className="h-full w-full object-cover" />
                  </button>
                  {image.isPrimary && <span className="absolute bottom-0 left-0 right-0 bg-brand text-center text-[9px] font-bold text-white">PRIMARY</span>}
                  <button onClick={() => setRemoveImage(image)} className="absolute right-0 top-0 rounded-bl bg-white/90 p-0.5 text-rose-600" aria-label="Remove image"><X size={12} /></button>
                </div>
              ))}
              <label className="grid h-16 w-16 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-line text-muted hover:border-brand hover:text-brand" title="Upload images">
                <ImagePlus size={19} />
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={upload} disabled={busy} />
              </label>
            </div>
          </div>
        </Card>

        <div className="space-y-5">
          <Card>
            <SectionHeader title="Product information" icon={Package} />
            <div className="border-t border-line px-5 py-2">
              <Row label="Description" value={product.description || '—'} />
              <Row label="Brand" value={product.brand} />
              <Row label="Weight / quantity" value={product.weight !== null ? `${product.weight} ${product.unit}` : product.unit} />
              <Row label="Barcode / EAN" value={product.barcode} />
              <Row label="Last updated" value={dateTime(product.updatedAt)} />
            </div>
          </Card>

          <Card>
            <SectionHeader title="Pricing & margin" icon={CircleDollarSign} />
            <div className="border-t border-line px-5 py-2">
              <Row label="Selling price" value={money(product.sellingPrice)} />
              <Row label="MRP" value={money(product.mrp)} />
              <Row label="Purchase cost" value={money(product.purchaseCost)} />
              <Row label="Gross margin" value={<span className="text-brand">{money(product.grossMargin)} ({product.grossMarginPercentage}%)</span>} />
              <Row label="Discount" value={`${money(product.discountAmount)} (${product.discountPercentage}%)`} />
              <Row label="GST" value={`${product.gstPercentage}% (${product.gstIncluded ? 'included' : 'excluded'})`} />
            </div>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <SectionHeader title="Inventory" icon={Store} />
          <div className="border-t border-line px-5 py-2">
            <Row label="Stock type" value={product.stockType === 'physical' ? 'Physical shop' : 'Dropshipping'} />
            {product.stockType === 'physical' ? <>
              <Row label="Available stock" value={num(product.availableStock)} />
              <Row label="Reorder level" value={num(product.reorderLevel)} />
              <Row label="Store location" value={product.storeLocationName} />
              <Row label="Stock value" value={money(product.availableStock * product.purchaseCost)} />
            </> : <>
              <Row label="Physical stock" value="Not tracked" />
              <Row label="Supplier" value={product.supplierName} />
            </>}
          </div>
        </Card>

        <Card>
          <SectionHeader title="Supplier details" icon={Truck} />
          <div className="border-t border-line px-5 py-2">
            <Row label="Supplier" value={product.supplierName} />
            <Row label="Supplier SKU" value={product.supplierSku} />
            <Row label="Supplier cost" value={product.supplierCost !== null ? money(product.supplierCost) : null} />
            <Row label="Lead time" value={product.deliveryLeadTime !== null ? `${product.deliveryLeadTime} days` : null} />
            <Row label="Supplier-managed" value={product.supplierManagedStock ? 'Yes' : 'No'} />
          </div>
        </Card>

        <Card>
          <SectionHeader title="Channels & status" icon={ShieldCheck} />
          <div className="border-t border-line px-5 py-2">
            <Row label={<span className="flex items-center gap-1.5"><Globe2 size={13} /> Website</span>} value={<Badge tone={product.showOnWebsite ? 'success' : 'neutral'}>{product.showOnWebsite ? 'Visible' : 'Hidden'}</Badge>} />
            <Row label="Flutter POS" value={<Badge tone={product.showInFlutterPos ? 'success' : 'neutral'}>{product.showInFlutterPos ? 'Visible' : 'Hidden'}</Badge>} />
            <Row label="Status" value={<Badge tone={product.status === 'active' ? 'success' : 'neutral'}>{product.status}</Badge>} />
            <Row label="Featured" value={product.isFeatured ? 'Yes' : 'No'} />
          </div>
          <p className="border-t border-line px-5 py-3 text-[11px] leading-relaxed text-muted">
            Visibility flags are saved preferences only. Website and Flutter synchronisation are not connected.
          </p>
        </Card>
      </div>

      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={deleteProduct} loading={busy}
        title="Delete product?" description={`"${product.productName}" will be deactivated and hidden from the catalogue. Historical inventory records are retained.`} confirmLabel="Delete product" />
      <ConfirmDialog open={Boolean(removeImage)} onClose={() => setRemoveImage(null)} onConfirm={deleteImage} loading={busy}
        title="Remove image?" description="This image will be deleted from storage and from the product record." confirmLabel="Remove image" />
    </div>
  )
}
