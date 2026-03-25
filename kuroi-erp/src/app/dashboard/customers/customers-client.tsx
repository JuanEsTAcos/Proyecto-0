// src/app/dashboard/customers/customers-client.tsx
'use client'

import { useState } from 'react'
import { Plus, Trash2, Pencil, User, Phone, Mail, Star, AlertTriangle, Sparkles } from 'lucide-react'
import { type ColumnDef } from '@tanstack/react-table'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DataTable } from '@/components/app/data-table'
import { CustomerSheet } from '@/components/app/customer-sheet'
import { createCustomer, updateCustomer, deleteCustomer } from '@/lib/actions/customers'
import { getRFMBadge, getRFMStats } from '@/lib/rfm'
import type { Customer } from '@/lib/types'

type Props = { initialCustomers: Customer[] }

const EMPTY_FORM = {
  full_name: '',
  email: '',
  phone: '',
  birthdate: '',
  notes: '',
}

export function CustomersClient({ initialCustomers }: Props) {
  const [customers, setCustomers] = useState<Customer[]>(initialCustomers)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [activeFilter, setActiveFilter] = useState<string>('')

const filteredCustomers = activeFilter === ''
  ? customers
  : activeFilter === 'regular'
  ? customers.filter((c) => getRFMBadge(c) === null)
  : customers.filter((c) => {
      const badge = getRFMBadge(c)
      if (activeFilter === 'vip') return badge?.label === 'VIP'
      if (activeFilter === 'risk') return badge?.label === 'En riesgo'
      if (activeFilter === 'new') return badge?.label === 'Nuevo'
      return true
    })
  const [form, setForm] = useState(EMPTY_FORM)

  const stats = getRFMStats(customers)

  function setField(key: keyof typeof EMPTY_FORM, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  function openEdit(customer: Customer) {
    setEditing(customer)
    setForm({
      full_name: customer.full_name,
      email: customer.email ?? '',
      phone: customer.phone ?? '',
      birthdate: customer.birthdate ?? '',
      notes: customer.notes ?? '',
    })
    setOpen(true)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.full_name) return
    setLoading(true)

    const payload = {
      full_name: form.full_name,
      email: form.email || undefined,
      phone: form.phone || undefined,
      birthdate: form.birthdate || undefined,
      notes: form.notes || undefined,
    }

    try {
      if (editing) {
        const updated = await updateCustomer(editing.id, payload)
        setCustomers((prev) =>
          prev.map((c) => (c.id === editing.id ? (updated as Customer) : c))
        )
      } else {
        const created = await createCustomer(payload)
        setCustomers((prev) => [created as Customer, ...prev])
      }
      setOpen(false)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    setCustomers((prev) => prev.filter((c) => c.id !== id))
    await deleteCustomer(id)
  }

  const columns: ColumnDef<Customer>[] = [
    {
      accessorKey: 'full_name',
      header: 'Cliente',
      cell: ({ row }) => {
        const badge = getRFMBadge(row.original)
        const initials = row.original.full_name
          .split(' ')
          .map((n) => n[0])
          .slice(0, 2)
          .join('')
          .toUpperCase()
        return (
          <button
            onClick={() => setSelectedCustomer(row.original)}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity text-left"
          >
            <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center shrink-0">
              <span className="text-xs font-semibold text-primary">{initials}</span>
            </div>
            <div>
              <p className="font-medium text-foreground text-sm">{row.original.full_name}</p>
              {badge && (
                <span className={`text-[10px] font-medium ${badge.color}`}>
                  {badge.label}
                </span>
              )}
            </div>
          </button>
        )
      },
    },
    {
      accessorKey: 'phone',
      header: 'Contacto',
      cell: ({ row }) => (
        <div className="space-y-0.5">
          {row.original.phone && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Phone size={11} />
              {row.original.phone}
            </div>
          )}
          {row.original.email && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Mail size={11} />
              {row.original.email}
            </div>
          )}
          {!row.original.phone && !row.original.email && (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'visit_count',
      header: 'Visitas',
      cell: ({ row }) => (
        <span className="font-medium text-foreground">
          {row.original.visit_count}
        </span>
      ),
    },
    {
      accessorKey: 'last_visit_at',
      header: 'Última visita',
      // Busca esta función en la columna last_visit_at
cell: ({ row }) => {
  if (!row.original.last_visit_at)
    return <span className="text-xs text-muted-foreground">Sin visitas</span>
  
  // Fix zona horaria Colombia
  const date = new Date(row.original.last_visit_at)
  const nowColombia = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'America/Bogota' })
  )
  const dateColombia = new Date(
    date.toLocaleString('en-US', { timeZone: 'America/Bogota' })
  )
  const days = Math.floor(
    (nowColombia.getTime() - dateColombia.getTime()) / (1000 * 60 * 60 * 24)
  )
  return (
    <span className={`text-xs ${days > 30 ? 'text-destructive' : 'text-muted-foreground'}`}>
      {days === 0 ? 'Hoy' : days === 1 ? 'Ayer' : `Hace ${days} días`}
    </span>
  )
},
    },
    {
      id: 'rfm',
      header: 'Estado',
      cell: ({ row }) => {
        const badge = getRFMBadge(row.original)
        if (!badge) return <span className="text-xs text-muted-foreground">Regular</span>
        return (
          <span
            className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full border font-medium ${badge.color} ${badge.bg} ${badge.border}`}
          >
            {badge.label === 'VIP' && <Star size={10} />}
            {badge.label === 'En riesgo' && <AlertTriangle size={10} />}
            {badge.label === 'Nuevo' && <Sparkles size={10} />}
            {badge.label}
          </span>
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
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Clientes</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {customers.length} clientes registrados
          </p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 h-9"
          onClick={openCreate}
        >
          <Plus size={15} />
          Añadir cliente
        </Button>
      </div>

      {/* RFM Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'VIP', value: stats.vip, color: 'text-amber-400', bg: 'bg-amber-400/10', icon: Star },
          { label: 'En riesgo', value: stats.atRisk, color: 'text-red-400', bg: 'bg-red-500/15', border: 'border-red-500/30', icon: AlertTriangle },
          { label: 'Nuevos', value: stats.new, color: 'text-blue-400', bg: 'bg-blue-400/10', icon: Sparkles },
          { label: 'Regulares', value: stats.regular, color: 'text-muted-foreground', bg: 'bg-secondary', icon: User },
        ].map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className={`${stat.bg} border ${'border' in stat ? stat.border : 'border-border'} rounded-lg p-4 flex items-center gap-3`}>
              <Icon size={16} className={stat.color} />
              <div>
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <p className={`text-xl font-semibold ${stat.color}`}>{stat.value}</p>
              </div>
            </div>
          )
        })}
      </div>

      {/* Tabla */}
      <DataTable
  columns={columns}
  data={filteredCustomers}
  searchKey="full_name"
  searchPlaceholder="Buscar cliente..."
  filters={[
    { label: 'VIP',        value: 'vip',     color: '#fbbf24' },
    { label: 'En riesgo',  value: 'risk',    color: '#ef4444' },
    { label: 'Nuevos',     value: 'new',     color: '#60a5fa' },
    { label: 'Regulares',  value: 'regular', color: '#71717a' },
  ]}
  activeFilter={activeFilter}
  onFilterChange={setActiveFilter}
/>

      {/* Modal crear/editar */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <User size={16} className="text-primary" />
              {editing ? 'Editar cliente' : 'Nuevo cliente'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Nombre completo *
              </Label>
              <Input
                value={form.full_name}
                onChange={(e) => setField('full_name', e.target.value)}
                placeholder="Ej: Juan García"
                className="bg-background border-border"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Teléfono
                </Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  placeholder="3001234567"
                  className="bg-background border-border"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                  Email
                </Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setField('email', e.target.value)}
                  placeholder="cliente@email.com"
                  className="bg-background border-border"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Fecha de nacimiento
              </Label>
              <Input
                type="date"
                value={form.birthdate}
                onChange={(e) => setField('birthdate', e.target.value)}
                className="bg-background border-border"
              />
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Notas
              </Label>
              <Input
                value={form.notes}
                onChange={(e) => setField('notes', e.target.value)}
                placeholder="Alergias, preferencias..."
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
                {loading ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear cliente'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Sheet perfil del cliente */}
      {selectedCustomer && (
        <CustomerSheet
          customer={selectedCustomer}
          open={!!selectedCustomer}
          onClose={() => setSelectedCustomer(null)}
        />
      )}
    </div>
  )
}