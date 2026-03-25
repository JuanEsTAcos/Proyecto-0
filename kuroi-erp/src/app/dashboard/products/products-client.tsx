'use client'

import { useState } from 'react'
import { Plus, Trash2, Package, Pencil, AlertTriangle } from 'lucide-react'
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
import { createProduct, updateProduct, deleteProduct } from '@/lib/actions/catalog'
import type { Product, Category } from '@/lib/types'

type Props = {
  initialProducts: Product[]
  categories: Category[]
}

const EMPTY_FORM = {
  name: '',
  categoryId: '',
  sku: '',
  price: '',
  cost: '',
  stock: '0',
  stockMin: '0',
}

export function ProductsClient({ initialProducts, categories }: Props) {
  const [products, setProducts] = useState<Product[]>(initialProducts)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [activeFilter, setActiveFilter] = useState('')
  const [form, setForm] = useState(EMPTY_FORM)

  const filteredProducts = activeFilter
    ? products.filter((p) => p.category_id === activeFilter)
    : products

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

  function openEdit(product: Product) {
    setEditing(product)
    setForm({
      name: product.name,
      categoryId: product.category_id ?? '',
      sku: product.sku ?? '',
      price: String(product.price),
      cost: String(product.cost),
      stock: String(product.stock),
      stockMin: String(product.stock_min),
    })
    setOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name || !form.price) return
    setLoading(true)

    const payload = {
      name: form.name,
      category_id: form.categoryId || undefined,
      sku: form.sku || undefined,
      price: parseFloat(form.price),
      cost: parseFloat(form.cost || '0'),
      stock: parseInt(form.stock),
      stock_min: parseInt(form.stockMin),
    }

    try {
      if (editing) {
        const updated = await updateProduct(editing.id, payload)
        setProducts((prev) =>
          prev.map((p) => (p.id === editing.id ? (updated as Product) : p))
        )
      } else {
        const created = await createProduct(payload)
        setProducts((prev) => [created as Product, ...prev])
      }
      setOpen(false)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    setProducts((prev) => prev.filter((p) => p.id !== id))
    await deleteProduct(id)
  }

  const columns: ColumnDef<Product>[] = [
    {
      accessorKey: 'name',
      header: 'Nombre',
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-foreground">{row.original.name}</p>
          {row.original.sku && (
            <p className="text-xs text-muted-foreground">
              SKU: {row.original.sku}
            </p>
          )}
        </div>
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
      accessorKey: 'stock',
      header: 'Stock',
      cell: ({ row }) => {
        const low = row.original.stock <= row.original.stock_min
        return (
          <div className="flex items-center gap-1.5">
            {low && <AlertTriangle size={12} className="text-amber-400" />}
            <span
              className={
                low ? 'text-amber-400 font-medium' : 'text-foreground'
              }
            >
              {row.original.stock}
            </span>
          </div>
        )
      },
    },
    {
      accessorKey: 'price',
      header: 'Precio venta',
      cell: ({ row }) => (
        <span className="font-medium text-primary">
          ${row.original.price.toLocaleString('es-CO')}
        </span>
      ),
    },
    {
      accessorKey: 'cost',
      header: 'Costo',
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          ${row.original.cost.toLocaleString('es-CO')}
        </span>
      ),
    },
    {
      id: 'margin',
      header: 'Margen',
      cell: ({ row }) => {
        const margin =
          row.original.price > 0
            ? (
                ((row.original.price - row.original.cost) /
                  row.original.price) *
                100
              ).toFixed(0)
            : '0'
        return (
          <span className="text-emerald-400 text-xs font-medium">{margin}%</span>
        )
      },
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
          <h1 className="text-xl font-semibold tracking-tight">Productos</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Inventario y stock del negocio
          </p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 h-9"
          onClick={openCreate}
        >
          <Plus size={15} />
          Añadir producto
        </Button>
      </div>

      <DataTable
        columns={columns}
        data={filteredProducts}
        searchKey="name"
        searchPlaceholder="Buscar producto..."
        filters={categoryFilters}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
      />

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <Package size={16} className="text-primary" />
              {editing ? 'Editar producto' : 'Nuevo producto'}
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
                placeholder="Ej: Pomada para cabello"
                className="bg-background border-border"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Categoría
                </Label>
                <CategoryCombobox
                  categories={categories}
                  value={form.categoryId}
                  onChange={(v) => setField('categoryId', v)}
                  type="product"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  SKU
                </Label>
                <Input
                  value={form.sku}
                  onChange={(e) => setField('sku', e.target.value)}
                  placeholder="Opcional"
                  className="bg-background border-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Precio venta *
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
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Costo
                </Label>
                <Input
                  type="number"
                  value={form.cost}
                  onChange={(e) => setField('cost', e.target.value)}
                  placeholder="0"
                  min="0"
                  className="bg-background border-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Stock actual
                </Label>
                <Input
                  type="number"
                  value={form.stock}
                  onChange={(e) => setField('stock', e.target.value)}
                  min="0"
                  className="bg-background border-border"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Stock mínimo
                </Label>
                <Input
                  type="number"
                  value={form.stockMin}
                  onChange={(e) => setField('stockMin', e.target.value)}
                  min="0"
                  className="bg-background border-border"
                />
              </div>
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
                  : 'Crear producto'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}