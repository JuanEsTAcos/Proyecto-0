// src/components/app/category-combobox.tsx
'use client'

import { useState, useRef, useEffect } from 'react'
import { Plus, Trash2, ChevronDown, Search } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { createCategory, deleteCategory } from '@/lib/actions/catalog'
import type { Category } from '@/lib/types'

type Props = {
  categories: Category[]
  value: string
  onChange: (value: string) => void
  type: 'service' | 'product' | 'both'
}

export function CategoryCombobox({ categories, value, onChange, type }: Props) {
  const [items, setItems] = useState<Category[]>(categories)
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  const selected = items.find((c) => c.id === value)

  const filteredItems = items.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase())
  )

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
        setSearch('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  async function handleCreate() {
    if (!newName.trim()) return
    setCreating(true)
    try {
      const newCat = await createCategory({ name: newName.trim(), type })
      setItems((prev) => [...prev, newCat])
      onChange(newCat.id)
      setNewName('')
      setShowNew(false)
    } finally {
      setCreating(false)
    }
  }

  async function handleDelete(e: React.MouseEvent, catId: string) {
    e.stopPropagation()
    setDeletingId(catId)
    try {
      await deleteCategory(catId)
      setItems((prev) => prev.filter((c) => c.id !== catId))
      if (value === catId) onChange('')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="space-y-2">
      <div ref={ref} className="relative">
        {/* Trigger */}
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="w-full flex items-center justify-between px-3 h-9 rounded-md border border-border bg-card text-sm hover:bg-secondary transition-colors"
        >
          {selected ? (
            <span className="flex items-center gap-2">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: selected.color }}
              />
              <span className="text-foreground">{selected.name}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Seleccionar categoría</span>
          )}
          <ChevronDown
            size={14}
            className={`text-muted-foreground transition-transform shrink-0 ${open ? 'rotate-180' : ''}`}
          />
        </button>

        {/* Dropdown */}
        {open && (
          <div
            className="absolute left-0 right-0 top-[calc(100%+4px)] rounded-md border border-border shadow-xl overflow-hidden"
            style={{ backgroundColor: 'hsl(0,0%,9%)', zIndex: 9999 }}
          >
            {/* Mini búsqueda */}
            <div className="p-2 border-b border-border">
              <div className="relative">
                <Search
                  size={12}
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <input
                  autoFocus
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar categoría..."
                  className="w-full pl-7 pr-2 py-1.5 text-xs rounded bg-white/5 border border-border text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50"
                />
              </div>
            </div>

            {/* Lista con scroll — máximo 5 visibles */}
            <div className="overflow-y-auto" style={{ maxHeight: '160px' }}>
              {/* Opción vacía */}
              <button
                type="button"
                onClick={() => { onChange(''); setOpen(false); setSearch('') }}
                className={`w-full text-left px-3 py-2 text-sm transition-colors hover:bg-white/5 ${
                  value === '' ? 'text-primary font-medium' : 'text-muted-foreground'
                }`}
              >
                Sin categoría
              </button>

              {filteredItems.length === 0 && search && (
                <p className="px-3 py-3 text-xs text-muted-foreground text-center">
                  Sin resultados
                </p>
              )}

              {filteredItems.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between px-3 py-2 hover:bg-white/5 transition-colors group"
                >
                  <button
                    type="button"
                    onClick={() => { onChange(cat.id); setOpen(false); setSearch('') }}
                    className="flex items-center gap-2 flex-1 text-left"
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className={`text-sm ${
                      value === cat.id ? 'text-primary font-medium' : 'text-foreground'
                    }`}>
                      {cat.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleDelete(e, cat.id)}
                    disabled={deletingId === cat.id}
                    className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all p-1 shrink-0"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Crear nueva categoría */}
      {!showNew ? (
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-primary transition-colors"
        >
          <Plus size={12} />
          Nueva categoría
        </button>
      ) : (
        <div className="flex gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Nombre de categoría"
            className="h-8 text-xs bg-background border-border flex-1"
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); handleCreate() }
              if (e.key === 'Escape') { setShowNew(false); setNewName('') }
            }}
            autoFocus
          />
          <Button
            type="button"
            size="sm"
            onClick={handleCreate}
            disabled={creating || !newName.trim()}
            className="h-8 text-xs bg-primary hover:bg-primary/90 px-3"
          >
            {creating ? '...' : 'Crear'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => { setShowNew(false); setNewName('') }}
            className="h-8 text-xs border-border px-3"
          >
            ✕
          </Button>
        </div>
      )}
    </div>
  )
}