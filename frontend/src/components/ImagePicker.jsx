import { useEffect, useState } from 'react'
import { ImagePlus, Star, X } from 'lucide-react'
import { imageUrl } from '../utils/format'

const MAX_BYTES = 5 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp']

export default function ImagePicker({
  existing = [], removedIds = [], newFiles = [], primaryKey,
  onRemoveExisting, onAddFiles, onRemoveNew, onPrimary,
}) {
  const [previews, setPreviews] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    const urls = newFiles.map((file) => URL.createObjectURL(file))
    setPreviews(urls)
    return () => urls.forEach(URL.revokeObjectURL)
  }, [newFiles])

  const activeExisting = existing.filter((image) => !removedIds.includes(image.id))

  const onSelect = (event) => {
    const files = Array.from(event.target.files || [])
    setError('')
    const invalid = files.find((file) => !TYPES.includes(file.type) || file.size > MAX_BYTES)
    if (invalid) {
      setError('Only JPG, PNG or WebP files up to 5 MB each are accepted.')
      event.target.value = ''
      return
    }
    const room = Math.max(0, 10 - activeExisting.length - newFiles.length)
    if (files.length > room) setError(`You can upload up to ${10} images per product. ${room} slot(s) remaining.`)
    onAddFiles(files.slice(0, room))
    event.target.value = ''
  }

  const items = [
    ...activeExisting.map((image) => ({ key: `existing-${image.id}`, src: imageUrl(image.image_url || image.url), label: 'Uploaded' })),
    ...newFiles.map((file, index) => ({ key: `new-${index}`, src: previews[index], label: file.name })),
  ]

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((item, index) => (
          <div key={item.key} className={`relative overflow-hidden rounded-[10px] border-2 bg-canvas ${primaryKey === item.key ? 'border-brand' : 'border-line'}`}>
            <div className="aspect-square w-full overflow-hidden">
              {item.src ? <img src={item.src} alt={item.label} className="h-full w-full object-cover" />
                : <span className="grid h-full w-full place-items-center text-muted">No preview</span>}
            </div>
            <div className="flex items-center justify-between gap-1 border-t border-line bg-white px-2 py-1.5">
              <button type="button" onClick={() => onPrimary(item.key)}
                className={`flex items-center gap-1 text-[10px] font-semibold ${primaryKey === item.key ? 'text-brand' : 'text-muted hover:text-navy'}`}>
                <Star size={12} fill={primaryKey === item.key ? 'currentColor' : 'none'} />
                {primaryKey === item.key ? 'Primary' : 'Set primary'}
              </button>
              <button type="button" onClick={() => item.key.startsWith('new-') ? onRemoveNew(Number(item.key.slice(4))) : onRemoveExisting(Number(item.key.slice(9)))}
                className="rounded p-1 text-muted hover:bg-rose-50 hover:text-rose-600" aria-label="Remove image"><X size={13} /></button>
            </div>
            {index === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-navy/80 px-1.5 py-0.5 text-[9px] font-bold text-white">FIRST</span>}
          </div>
        ))}
        <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-2 rounded-[10px] border-2 border-dashed border-line bg-canvas text-muted transition hover:border-brand hover:text-brand">
          <ImagePlus size={22} />
          <span className="text-[11px] font-semibold">Upload images</span>
          <span className="text-[10px]">JPG, PNG, WebP · max 5 MB</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={onSelect} />
        </label>
      </div>
      {error && <p className="mt-2 text-[11px] font-medium text-rose-600">{error}</p>}
      <p className="muted mt-2 text-[11px]">The primary image is used in product listings. Remove an image to delete it from storage after saving.</p>
    </div>
  )
}
