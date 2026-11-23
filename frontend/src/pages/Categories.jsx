import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ChevronRight, FolderTree, ImagePlus, Pencil, Plus, Search, Trash2, X,
} from 'lucide-react'
import { categoriesApi, errorMessage } from '../services/api'
import { useToast } from '../context/ToastContext'
import {
  Badge, Button, Card, ConfirmDialog, EmptyState, Field, LoadingBlock,
  Modal, SectionHeader, Toggle,
} from '../components/ui'
import { imageUrl, num } from '../utils/format'

const blank = { name: '', description: '', parent_id: '', sort_order: '0', is_active: true, remove_image: false }

export default function Categories() {
  const { toast } = useToast()
  const [categories, setCategories] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(blank)
  const [image, setImage] = useState(null)
  const [preview, setPreview] = useState('')
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(null)
  const [expanded, setExpanded] = useState(() => new Set())

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await categoriesApi.list({ perPage: 200 })
      setCategories(res.data.data)
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => { load() }, [load])
  useEffect(() => {
    if (!image) { setPreview(''); return undefined }
    const url = URL.createObjectURL(image)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [image])

  const tree = useMemo(() => {
    const map = new Map(categories.map((category) => [category.id, { ...category, children: [] }]))
    const roots = []
    for (const category of map.values()) {
      if (category.parent_id && map.has(category.parent_id)) map.get(category.parent_id).children.push(category)
      else roots.push(category)
    }
    const matches = (node) => !search || node.name.toLowerCase().includes(search.toLowerCase())
      || node.children.some(matches)
    const filterTree = (nodes) => nodes.filter(matches).map((node) => ({ ...node, children: filterTree(node.children) }))
    return filterTree(roots)
  }, [categories, search])

  const descendants = useMemo(() => {
    if (!editing) return new Set()
    const found = new Set()
    const walk = (parentId) => {
      categories.filter((category) => String(category.parent_id) === String(parentId)).forEach((child) => {
        found.add(child.id)
        walk(child.id)
      })
    }
    walk(editing.id)
    return found
  }, [categories, editing])

  const openAdd = (parentId = '') => {
    setEditing(null)
    setForm({ ...blank, parent_id: parentId ? String(parentId) : '' })
    setImage(null)
  }

  const openEdit = (category) => {
    setEditing(category)
    setForm({
      name: category.name, description: category.description || '',
      parent_id: category.parent_id ? String(category.parent_id) : '',
      sort_order: String(category.sort_order), is_active: Boolean(category.is_active), remove_image: false,
    })
    setImage(null)
  }

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const save = async () => {
    if (!form.name.trim()) { toast('Category name is required', 'error'); return }
    setSaving(true)
    try {
      const body = new FormData()
      Object.entries(form).forEach(([key, value]) => body.append(key, String(value)))
      if (image) body.append('image', image)
      if (editing) await categoriesApi.update(editing.id, body)
      else await categoriesApi.create(body)
      toast(editing ? 'Category updated' : 'Category created')
      setEditing(null)
      load()
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!deleting) return
    setSaving(true)
    try {
      const res = await categoriesApi.remove(deleting.id)
      toast(res.data.message || 'Category deleted')
      setDeleting(null)
      load()
    } catch (error) {
      toast(errorMessage(error), 'error')
    } finally {
      setSaving(false)
    }
  }

  const toggleExpand = (id) => setExpanded((current) => {
    const next = new Set(current)
    if (next.has(id)) next.delete(id); else next.add(id)
    return next
  })

  const renderNode = (node, depth = 0) => (
    <div key={node.id}>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3 hover:bg-canvas/50" style={{ paddingLeft: `${20 + depth * 28}px` }}>
        <button onClick={() => toggleExpand(node.id)} className={`rounded p-1 text-muted hover:bg-white ${node.children.length ? '' : 'invisible'}`} aria-label="Toggle subcategories">
          <ChevronRight size={15} className={`transition ${expanded.has(node.id) ? 'rotate-90' : ''}`} />
        </button>
        {node.image_path ? <img src={imageUrl(node.image_path)} alt="" className="h-9 w-9 rounded-lg border border-line object-cover" />
          : <span className="grid h-9 w-9 place-items-center rounded-lg bg-canvas text-muted"><FolderTree size={16} /></span>}
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-navy">{node.name}</p>
          <p className="truncate text-[11px] text-muted">{node.description || 'No description'}</p>
        </div>
        <Badge tone="neutral">{num(node.product_count)} products</Badge>
        <Badge tone={node.is_active ? 'success' : 'neutral'} dot>{node.is_active ? 'Active' : 'Inactive'}</Badge>
        <div className="flex gap-1">
          {depth === 0 && <Button variant="ghost" size="sm" icon={Plus} onClick={() => openAdd(node.id)}>Sub</Button>}
          <button onClick={() => openEdit(node)} className="rounded-lg p-2 text-muted hover:bg-sky-50 hover:text-sky-600" title="Edit"><Pencil size={15} /></button>
          <button onClick={() => setDeleting(node)} className="rounded-lg p-2 text-muted hover:bg-rose-50 hover:text-rose-600" title="Delete"><Trash2 size={15} /></button>
        </div>
      </div>
      {expanded.has(node.id) && node.children.map((child) => renderNode(child, depth + 1))}
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[20px] font-bold tracking-tight text-navy">Categories</h2>
          <p className="muted mt-1">Nested categories and subcategories loaded from MySQL.</p>
        </div>
        <Button icon={Plus} onClick={() => openAdd()}>Add Category</Button>
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div className="relative min-w-[240px] flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-9" placeholder="Search categories…" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
          <Button variant="secondary" onClick={() => setExpanded(new Set(categories.map((category) => category.id)))}>Expand all</Button>
          <Button variant="ghost" onClick={() => setExpanded(new Set())}>Collapse all</Button>
        </div>
        {loading ? <LoadingBlock label="Loading categories…" />
          : tree.length === 0 ? <EmptyState icon={FolderTree} title="No categories found" description="Add a category to organise your catalogue." action={<Button icon={Plus} onClick={() => openAdd()}>Add Category</Button>} />
            : <div>{tree.map((node) => renderNode(node))}</div>}
      </Card>

      <Modal
        open={Boolean(editing) || form.name !== '' || Boolean(form.parent_id)}
        onClose={() => { setEditing(null); setForm(blank); setImage(null) }}
        title={editing ? 'Edit Category' : 'Add Category'}
        subtitle="Categories can be nested to create subcategories"
        footer={<>
          <Button variant="secondary" onClick={() => { setEditing(null); setForm(blank); setImage(null) }}>Cancel</Button>
          <Button loading={saving} onClick={save}>{editing ? 'Save Changes' : 'Create Category'}</Button>
        </>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Category name" required className="sm:col-span-2">
            <input className="input" value={form.name} onChange={(event) => set('name', event.target.value)} placeholder="e.g. Rice & Grains" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <textarea className="input min-h-20 resize-y" value={form.description} onChange={(event) => set('description', event.target.value)} />
          </Field>
          <Field label="Parent category">
            <select className="input" value={form.parent_id} onChange={(event) => set('parent_id', event.target.value)}>
              <option value="">None (top level)</option>
              {categories.filter((category) => category.id !== editing?.id && !descendants.has(category.id)).map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Sort order"><input className="input" type="number" min="0" value={form.sort_order} onChange={(event) => set('sort_order', event.target.value)} /></Field>
          <Field label="Category image" className="sm:col-span-2">
            <div className="flex items-center gap-4">
              <div className="h-20 w-20 overflow-hidden rounded-[10px] border border-line bg-canvas">
                {preview || (editing?.image_path && !form.remove_image)
                  ? <img src={preview || imageUrl(editing.image_path)} alt="" className="h-full w-full object-cover" />
                  : <span className="grid h-full w-full place-items-center text-muted"><ImagePlus size={19} /></span>}
              </div>
              <div className="flex-1">
                <label className="btn-secondary cursor-pointer">
                  <ImagePlus size={15} /> Choose image
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => { setImage(event.target.files?.[0] || null); set('remove_image', false) }} />
                </label>
                {editing?.image_path && !form.remove_image && <button onClick={() => set('remove_image', true)} className="ml-2 text-[11px] font-semibold text-rose-600 hover:underline">Remove</button>}
                <p className="muted mt-2 text-[11px]">JPG, PNG or WebP · max 5 MB</p>
              </div>
            </div>
          </Field>
          <div className="sm:col-span-2"><Toggle checked={form.is_active} onChange={(value) => set('is_active', value)} label="Active" description="Inactive categories remain in the database but can be filtered out." /></div>
        </div>
      </Modal>

      <ConfirmDialog open={Boolean(deleting)} onClose={() => setDeleting(null)} onConfirm={remove} loading={saving}
        title="Delete category?" description={`"${deleting?.name || ''}" will be permanently deleted. Categories containing products or subcategories cannot be deleted; deactivate them instead.`} confirmLabel="Delete category" />
    </div>
  )
}
