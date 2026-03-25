'use client'

import { useState } from 'react'
import { Plus, Trash2, Scissors, Pencil } from 'lucide-react'
import { type ColumnDef } from '@tanstack/react-table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DataTable } from '@/components/app/data-table'
import { CategoryCombobox } from '@/components/app/category-combobox'
import { createService, updateService, deleteService } from '@/lib/actions/catalog'
import type { Service, Category } from '@/lib/types'

type Props = {
  initialServices: Service[]
  categories: Category[]
}

const EMPTY_FORM = {
  name: '',
  description: '',
  categoryId: '',
  duration: '30',
  price: '',
}

export function ServicesClient({ initialServices, categories }: Props) {
  const [services, setServices] = useState<Service[]>(initialServices)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Service | null>(null)
  const [activeFilter, setActiveFilter] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)

  const filteredServices = activeFilter
    ? services.filter((s) => s.category_id === activeFilter)
    : services

  const categoryFilters = categories.map((c) => ({
    label: c.name,
    value: c.id,
    color: c.color,
  }))

  function setField(key: keyof typeof EMPTY_FORM, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  function openEdit(service: Service) {
    setEditing(service)
    setForm({
      name: service.name,
      description: service.description ?? '',
      categoryId: service.category_id ?? '',
      duration: String(service.duration_min),
      price: String(service.price),
    })
    setOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name || !form.price) return
    setLoading(true)

    const payload = {
      name: form.name,
      description: form.description || undefined,
      category_id: form.categoryId || undefined,
      duration_min: parseInt(form.duration),
      price: parseFloat(form.price),
    }

    try {
      if (editing) {
        const updated = await updateService(editing.id, payload)
        setServices((prev) =>
          prev.map((s) => (s.id === editing.id ? (updated as Service) : s))
        )
      } else {
        const created = await createService(payload)
        setServices((prev) => [created as Service, ...prev])
      }
      setOpen(false)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    setServices((prev) => prev.filter((s) => s.id !== id))
    await deleteService(id)
  }

  const columns: ColumnDef<Service>[] = [
    {
      accessorKey: 'name',
      header: 'Nombre',
      cell: ({ row }) => (
        <span className="font-medium text-foreground">{row.original.name}</span>
      ),
    },
    {
      accessorKey: 'categories',
      header: 'Categoría',
      cell: ({ row }) => {
        const cat = row.original.categories
        return cat ? (
          <Badge
            variant="outline"
            className="text-xs"
            style={{ color: cat.color, borderColor: cat.color + '40' }}
          >
            {cat.name}
          </Badge>
        ) : (
          <span className="text-muted-foreground text-xs">—</span>
        )
      },
    },
    {
      accessorKey: 'duration_min',
      header: 'Duración',
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {row.original.duration_min} min
        </span>
      ),
    },
    {
      accessorKey: 'price',
      header: 'Precio',
      cell: ({ row }) => (
        <span className="font-medium text-primary">
          ${row.original.price.toLocaleString('es-CO')}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => (
        <div className="flex items-center gap-1 justify-end">
          <Button
            variant="ghost"
            size="icon"
            className="w-7 h-7 text-muted-foreground hover:text-foreground"
            onClick={() => openEdit(row.original)}
          >
            <Pencil size={13} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="w-7 h-7 text-muted-foreground hover:text-destructive"
            onClick={() => handleDelete(row.original.id)}
          >
            <Trash2 size={13} />
          </Button>
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Servicios</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Catálogo de servicios del negocio
          </p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 h-9"
          onClick={openCreate}
        >
          <Plus size={15} />
          Añadir servicio
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={filteredServices}
        searchKey="name"
        searchPlaceholder="Buscar servicio..."
        filters={categoryFilters}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Scissors size={16} className="text-primary" />
              {editing ? 'Editar servicio' : 'Nuevo servicio'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Nombre *
              </Label>
              <Input
                value={form.name}
                onChange={(e) => setField('name', e.target.value)}
                placeholder="Ej: Corte clásico"
                className="bg-background border-border"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Categoría
              </Label>
              <CategoryCombobox
                categories={categories}
                value={form.categoryId}
                onChange={(v) => setField('categoryId', v)}
                type="service"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Duración (min) *
                </Label>
                <Input
                  type="number"
                  value={form.duration}
                  onChange={(e) => setField('duration', e.target.value)}
                  min="5"
                  step="5"
                  className="bg-background border-border"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Precio *
                </Label>
                <Input
                  type="number"
                  value={form.price}
                  onChange={(e) => setField('price', e.target.value)}
                  placeholder="0"
                  min="0"
                  className="bg-background border-border"
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Descripción
              </Label>
              <Input
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                placeholder="Opcional"
                className="bg-background border-border"
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 border-border"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className="flex-1 bg-primary hover:bg-primary/90"
              >
                {loading
                  ? 'Guardando...'
                  : editing
                  ? 'Guardar cambios'
                  : 'Crear servicio'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}