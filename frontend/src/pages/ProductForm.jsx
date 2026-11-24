import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Calculator, Image as ImageIcon, Info, Package, Save,
  Settings2, ShieldCheck, Store, Truck,
} from 'lucide-react'
import { categoriesApi, errorMessage, productsApi, toFormData } from '../services/api'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, Field, LoadingBlock, SectionHeader, Toggle } from '../components/ui'
import ImagePicker from '../components/ImagePicker'
import { money } from '../utils/format'

const blank = {
  product_name: '', description: '', sku: '', barcode: '', category_id: '', subcategory_id: '',
  brand: '', weight: '', unit: 'piece',
  selling_price: '', mrp: '', purchase_cost: '0', gst_percentage: '0', gst_included: true,
  stock_type: 'physical', available_stock: '0', reorder_level: '0', store_location_id: '',
  supplier_id: '', supplier_name: '', supplier_sku: '', supplier_cost: '', delivery_lead_time: '',
  supplier_managed_stock: true,
  show_on_website: false, show_in_flutter_pos: false, is_featured: false, status: 'active',
  stock_adjustment_reason: '',
}

export default function ProductForm() {
  const { id } = useParams()
  const editing = Boolean(id)
  const navigate = useNavigate()
  const { toast } = useToast()
  const [form, setForm] = useState(blank)
  const [categories, setCategories] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [locations, setLocations] = useState([])
  const [existingImages, setExistingImages] = useState([])
  const [removedIds, setRemovedIds] = useState([])
  const [newFiles, setNewFiles] = useState([])
  const [primaryKey, setPrimaryKey] = useState('')
  const [loading, setLoading] = useState(editing)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([
      categoriesApi.list({ perPage: 200 }),
      productsApi.options().catch(() => ({ data: { data: { suppliers: [], locations: [] } } })),
      editing ? productsApi.get(id) : Promise.resolve(null),
    ]).then(([categoryRes, optionsRes, productRes]) => {
      if (!active) return
      setCategories(categoryRes.data.data)
      setSuppliers(optionsRes.data.data.suppliers || [])
      setLocations(optionsRes.data.data.locations || [])
      if (productRes) {
        const p = productRes.data.data
        setForm({
          product_name: p.productName, description: p.description || '', sku: p.sku, barcode: p.barcode || '',
          category_id: p.categoryId || '', subcategory_id: p.subcategoryId || '', brand: p.brand || '',
          weight: p.weight ?? '', unit: p.unit,
          selling_price: String(p.sellingPrice), mrp: String(p.mrp), purchase_cost: String(p.purchaseCost),
          gst_percentage: String(p.gstPercentage), gst_included: p.gstIncluded,
          stock_type: p.stockType, available_stock: String(p.availableStock), reorder_level: String(p.reorderLevel),
          store_location_id: p.storeLocationId || '', supplier_id: p.supplierId || '', supplier_name: p.supplierName || '',
          supplier_sku: p.supplierSku || '', supplier_cost: p.supplierCost === null ? '' : String(p.supplierCost),
          delivery_lead_time: p.deliveryLeadTime ?? '', supplier_managed_stock: p.supplierManagedStock,
          show_on_website: p.showOnWebsite, show_in_flutter_pos: p.showInFlutterPos,
          is_featured: p.isFeatured, status: p.status, stock_adjustment_reason: '',
        })
        const images = p.images || []
        setExistingImages(images)
        const primary = images.find((image) => image.isPrimary) || images[0]
        setPrimaryKey(primary ? `existing-${primary.id}` : '')
      }
    }).catch((error) => toast(errorMessage(error), 'error'))
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [editing, id, toast])

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const calculation = useMemo(() => {
    const selling = Number(form.selling_price || 0)
    const mrp = Number(form.mrp || 0)
    const cost = Number(form.purchase_cost || 0)
    const margin = selling - cost
    const discount = mrp - selling
    return {
      margin,
      marginPct: selling > 0 ? (margin / selling) * 100 : 0,
      discount,
      discountPct: mrp > 0 ? (discount / mrp) * 100 : 0,
    }
  }, [form.selling_price, form.mrp, form.purchase_cost])

  const validate = () => {
    if (!form.product_name.trim()) return 'Product name is required'
    if (!form.sku.trim()) return 'SKU is required'
    if (Number(form.selling_price) <= 0) return 'Selling price must be greater than zero'
    if (Number(form.mrp) < Number(form.selling_price)) return 'MRP cannot be lower than selling price'
    if (form.stock_type === 'dropshipping' && !form.supplier_id && !form.supplier_name.trim()) return 'Supplier name is required for dropshipping products'
    return null
  }

  const buildPayload = () => {
    const payload = {
      ...form,
      category_id: form.category_id || null,
      subcategory_id: form.subcategory_id || null,
      store_location_id: form.store_location_id || null,
      supplier_id: form.supplier_id || null,
      remove_image_ids: JSON.stringify(removedIds),
      primary_image_id: primaryKey.startsWith('existing-') ? primaryKey.slice(9) : primaryKey,
      primary_image_index: primaryKey.startsWith('new-') ? Number(primaryKey.slice(4)) : 0,
    }
    const body = toFormData(payload)
    newFiles.forEach((file) => body.append('images', file))
    return body
  }

  const submit = async (addAnother = false) => {
    const problem = validate()
    if (problem) {
      toast(problem, 'error')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        const res = await productsApi.update(id, buildPayload())
        toast(res.data.message || 'Product updated')
        navigate('/products')
      } else {
        const res = await productsApi.create(buildPayload())
        toast(res.data.message || 'Product created')
        if (addAnother) {
          setForm({ ...blank })
          setNewFiles([])
          setRemovedIds([])
          setPrimaryKey('')
        } else navigate('/products')
      }
    } catch (error) {
      toast(errorMessage(error), 'error')
      const details = error.response?.data?.error?.details
      if (Array.isArray(details) && details[0]?.message) toast(details[0].message, 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Card><LoadingBlock label="Loading product details…" /></Card>

  const parentCategories = categories.filter((category) => !category.parent_id)
  const subcategories = categories.filter((category) => String(category.parent_id) === String(form.category_id))
  const isPhysical = form.stock_type === 'physical'

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button onClick={() => navigate('/products')} className="mb-2 flex items-center gap-1.5 text-[12px] font-semibold text-muted hover:text-brand"><ArrowLeft size={14} /> Back to products</button>
          <h2 className="text-[20px] font-bold tracking-tight text-navy">{editing ? 'Edit Product' : 'Add New Product'}</h2>
          <p className="muted mt-1">{editing ? 'Update the details below and save to MySQL.' : 'Fill in the details below. All values are saved to MySQL.'}</p>
        </div>
        <Badge tone={isPhysical ? 'neutral' : 'info'}>{isPhysical ? 'Physical shop product' : 'Dropshipping product'}</Badge>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <Card>
            <SectionHeader title="A. Product information" subtitle="Core catalogue details" icon={Package} />
            <div className="grid gap-4 border-t border-line p-5 sm:grid-cols-2">
              <Field label="Product name" required className="sm:col-span-2">
                <input className="input" value={form.product_name} onChange={(e) => set('product_name', e.target.value)} placeholder="e.g. Basmati Rice 5kg" />
              </Field>
              <Field label="Description" className="sm:col-span-2">
                <textarea className="input min-h-24 resize-y" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Describe the product…" />
              </Field>
              <Field label="SKU" required><input className="input font-mono" value={form.sku} onChange={(e) => set('sku', e.target.value)} placeholder="AR-GR-001" /></Field>
              <Field label="Barcode / EAN"><input className="input font-mono" value={form.barcode} onChange={(e) => set('barcode', e.target.value)} placeholder="8901234560012" /></Field>
              <Field label="Category">
                <select className="input" value={form.category_id} onChange={(e) => { set('category_id', e.target.value); set('subcategory_id', '') }}>
                  <option value="">Select category</option>
                  {parentCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </Field>
              <Field label="Subcategory">
                <select className="input" value={form.subcategory_id} onChange={(e) => set('subcategory_id', e.target.value)} disabled={!form.category_id}>
                  <option value="">None</option>
                  {subcategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
                </select>
              </Field>
              <Field label="Brand"><input className="input" value={form.brand} onChange={(e) => set('brand', e.target.value)} placeholder="Brand name" /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Weight / quantity"><input className="input" type="number" min="0" step="0.001" value={form.weight} onChange={(e) => set('weight', e.target.value)} placeholder="1.000" /></Field>
                <Field label="Unit">
                  <select className="input" value={form.unit} onChange={(e) => set('unit', e.target.value)}>
                    {['kg', 'g', 'litre', 'ml', 'piece', 'pack', 'other'].map((unit) => <option key={unit} value={unit}>{unit}</option>)}
                  </select>
                </Field>
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeader title="B. Product images" subtitle="Upload up to 10 images · JPG, PNG or WebP · 5 MB each" icon={ImageIcon} />
            <div className="border-t border-line p-5">
              <ImagePicker
                existing={existingImages} removedIds={removedIds} newFiles={newFiles} primaryKey={primaryKey}
                onAddFiles={(files) => setNewFiles((current) => [...current, ...files])}
                onRemoveNew={(index) => {
                  setNewFiles((current) => current.filter((_, i) => i !== index))
                  if (primaryKey === `new-${index}`) setPrimaryKey('')
                }}
                onRemoveExisting={(imageId) => {
                  setRemovedIds((current) => [...current, imageId])
                  if (primaryKey === `existing-${imageId}`) setPrimaryKey('')
                }}
                onPrimary={setPrimaryKey}
              />
            </div>
          </Card>

          <Card>
            <SectionHeader title="C. Pricing & margin" subtitle="Calculated values update as you type" icon={Calculator} />
            <div className="grid gap-4 border-t border-line p-5 sm:grid-cols-2">
              <Field label="Selling price (₹)" required><input className="input" type="number" min="0" step="0.01" value={form.selling_price} onChange={(e) => set('selling_price', e.target.value)} /></Field>
              <Field label="MRP (₹)" required><input className="input" type="number" min="0" step="0.01" value={form.mrp} onChange={(e) => set('mrp', e.target.value)} /></Field>
              <Field label="Purchase cost (₹)"><input className="input" type="number" min="0" step="0.01" value={form.purchase_cost} onChange={(e) => set('purchase_cost', e.target.value)} /></Field>
              <Field label="GST percentage"><input className="input" type="number" min="0" max="100" step="0.01" value={form.gst_percentage} onChange={(e) => set('gst_percentage', e.target.value)} /></Field>
              <Field label="GST treatment" className="sm:col-span-2">
                <select className="input" value={form.gst_included ? 'included' : 'excluded'} onChange={(e) => set('gst_included', e.target.value === 'included')}>
                  <option value="included">GST included in prices</option>
                  <option value="excluded">GST excluded from prices</option>
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3 rounded-[10px] border border-line bg-canvas p-4 sm:col-span-2">
                <div><p className="text-[11px] text-muted">Gross margin</p><p className="mt-1 text-[16px] font-bold text-navy">{money(calculation.margin)}</p><p className="text-[11px] text-muted">{calculation.marginPct.toFixed(2)}% of selling price</p></div>
                <div><p className="text-[11px] text-muted">Discount</p><p className="mt-1 text-[16px] font-bold text-navy">{money(calculation.discount)}</p><p className="text-[11px] text-muted">{calculation.discountPct.toFixed(2)}% off MRP</p></div>
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeader title="D. Inventory management" subtitle="Physical stock and dropshipping are handled independently" icon={Store} />
            <div className="border-t border-line p-5">
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['physical', Store, 'Physical Shop', 'Stock is held in your store and deducted here.'],
                  ['dropshipping', Truck, 'Dropshipping', 'Supplier fulfils orders; physical stock is never deducted.'],
                ].map(([value, Icon, label, description]) => (
                  <button key={value} type="button" onClick={() => set('stock_type', value)}
                    className={`flex items-start gap-3 rounded-[10px] border p-4 text-left transition ${form.stock_type === value ? 'border-brand bg-brand-light/50' : 'border-line hover:border-brand/50'}`}>
                    <Icon size={18} className={form.stock_type === value ? 'text-brand' : 'text-muted'} />
                    <span><span className="block text-[13px] font-semibold text-navy">{label}</span><span className="mt-0.5 block text-[11px] leading-relaxed text-muted">{description}</span></span>
                  </button>
                ))}
              </div>

              {isPhysical ? (
                <div className="mt-5 grid gap-4 sm:grid-cols-3">
                  <Field label="Available stock"><input className="input" type="number" min="0" step="1" value={form.available_stock} onChange={(e) => set('available_stock', e.target.value)} /></Field>
                  <Field label="Reorder level"><input className="input" type="number" min="0" step="1" value={form.reorder_level} onChange={(e) => set('reorder_level', e.target.value)} /></Field>
                  <Field label="Store location">
                    <select className="input" value={form.store_location_id} onChange={(e) => set('store_location_id', e.target.value)}>
                      <option value="">Not assigned</option>
                      {locations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
                    </select>
                  </Field>
                  {editing && <Field label="Reason for stock change" className="sm:col-span-3"><input className="input" value={form.stock_adjustment_reason} onChange={(e) => set('stock_adjustment_reason', e.target.value)} placeholder="e.g. Stock correction after audit" /></Field>}
                </div>
              ) : (
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <Field label="Supplier" required>
                    <select className="input" value={form.supplier_id} onChange={(e) => { set('supplier_id', e.target.value); set('supplier_name', '') }}>
                      <option value="">Select supplier</option>
                      {suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.supplier_name}</option>)}
                    </select>
                  </Field>
                  <Field label="Or new supplier name"><input className="input" value={form.supplier_name} onChange={(e) => { set('supplier_name', e.target.value); if (e.target.value) set('supplier_id', '') }} placeholder="Type to create a supplier" /></Field>
                  <Field label="Supplier SKU"><input className="input font-mono" value={form.supplier_sku} onChange={(e) => set('supplier_sku', e.target.value)} /></Field>
                  <Field label="Supplier cost (₹)"><input className="input" type="number" min="0" step="0.01" value={form.supplier_cost} onChange={(e) => set('supplier_cost', e.target.value)} /></Field>
                  <Field label="Delivery lead time (days)"><input className="input" type="number" min="0" step="1" value={form.delivery_lead_time} onChange={(e) => set('delivery_lead_time', e.target.value)} /></Field>
                  <div className="flex items-end"><Toggle checked={form.supplier_managed_stock} onChange={(value) => set('supplier_managed_stock', value)} label="Supplier-managed stock" description="Physical stock is not tracked or deducted." /></div>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <SectionHeader title="E. Sales channels" subtitle="Stored in MySQL as independent flags" icon={Settings2} />
            <div className="space-y-3 border-t border-line p-5">
              <Toggle checked={form.show_on_website} onChange={(value) => set('show_on_website', value)} label="Show on Website" description="Include this product in website listings when a storefront is connected." />
              <Toggle checked={form.show_in_flutter_pos} onChange={(value) => set('show_in_flutter_pos', value)} label="Show in Flutter Billing App" description="Include this product in Flutter POS product lists when connected." />
              <div className="flex gap-2 rounded-[10px] bg-sky-50 p-3 text-[11px] leading-relaxed text-sky-800">
                <Info size={14} className="mt-0.5 shrink-0" />
                These switches save visibility preferences only. No live website or Flutter synchronisation is performed.
              </div>
            </div>
          </Card>

          <Card>
            <SectionHeader title="F. Product status" subtitle="Control catalogue visibility" icon={ShieldCheck} />
            <div className="space-y-3 border-t border-line p-5">
              <Field label="Status">
                <select className="input" value={form.status} onChange={(e) => set('status', e.target.value)}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
              <Toggle checked={form.is_featured} onChange={(value) => set('is_featured', value)} label="Featured product" description="Highlight this product in reports and dashboards." />
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-col gap-2">
              <Button size="lg" loading={saving} onClick={() => submit(false)} icon={Save}>{editing ? 'Save Changes' : 'Save Product'}</Button>
              {!editing && <Button variant="secondary" loading={saving} onClick={() => submit(true)} icon={Save}>Save & Add Another</Button>}
              <Button variant="ghost" onClick={() => navigate('/products')}>Cancel</Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
