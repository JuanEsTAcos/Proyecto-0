// src/app/dashboard/employees/employees-client.tsx
'use client'

import { useState } from 'react'
import { Plus, Trash2, Pencil, UserCog, Circle } from 'lucide-react'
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
import { createEmployee, updateEmployee, deleteEmployee } from '@/lib/actions/employees'
import { getCompensationLabel, getCompensationColor, getRoleLabel } from '@/lib/compensation'
import type { Employee } from '@/lib/types'

type Props = { initialEmployees: Employee[] }

const COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#10b981', '#3b82f6', '#8b5cf6', '#ec4899',
]

const SELECTED_STYLE = {
  backgroundColor: '#4ade80',
  borderColor: '#4ade80',
  color: '#052e16',
}

const EMPTY_FORM = {
  full_name: '',
  email: '',
  phone: '',
  role: 'barber',
  compensation_type: 'commission',
  salary_amount: '',
  commission_pct: '',
  rent_amount: '',
  rent_frequency: 'monthly',
  color: COLORS[0],
  pos_pin: '',
}

export function EmployeesClient({ initialEmployees }: Props) {
  const [employees, setEmployees] = useState<Employee[]>(initialEmployees)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [editing, setEditing] = useState<Employee | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)

  function setField(key: keyof typeof EMPTY_FORM, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setOpen(true)
  }

  function openEdit(employee: Employee) {
    setEditing(employee)
    setForm({
      full_name: employee.full_name,
      email: employee.email ?? '',
      phone: employee.phone ?? '',
      role: employee.role,
      compensation_type: employee.compensation_type,
      salary_amount: String(employee.salary_amount || ''),
      commission_pct: String(employee.commission_pct || ''),
      rent_amount: String(employee.rent_amount || ''),
      rent_frequency: employee.rent_frequency ?? 'monthly',
      color: employee.color ?? COLORS[0],
      pos_pin: employee.pos_pin ?? '',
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
      role: form.role,
      compensation_type: form.compensation_type,
      salary_amount: parseFloat(form.salary_amount || '0'),
      commission_pct: parseFloat(form.commission_pct || '0'),
      rent_amount: parseFloat(form.rent_amount || '0'),
      rent_frequency: form.rent_frequency || undefined,
      color: form.color,
      pos_pin: form.pos_pin || undefined,
    }

    try {
      if (editing) {
        const updated = await updateEmployee(editing.id, payload)
        setEmployees((prev) =>
          prev.map((e) => (e.id === editing.id ? (updated as Employee) : e))
        )
      } else {
        const created = await createEmployee(payload)
        setEmployees((prev) => [created as Employee, ...prev])
      }
      setOpen(false)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete(id: string) {
    setEmployees((prev) => prev.filter((e) => e.id !== id))
    await deleteEmployee(id)
  }

  async function handleToggleActive(employee: Employee) {
    const updated = await updateEmployee(employee.id, {
      full_name: employee.full_name,
      email: employee.email ?? undefined,
      phone: employee.phone ?? undefined,
      role: employee.role,
      compensation_type: employee.compensation_type,
      salary_amount: employee.salary_amount,
      commission_pct: employee.commission_pct,
      rent_amount: employee.rent_amount,
      rent_frequency: employee.rent_frequency ?? undefined,
      color: employee.color,
      is_active: !employee.is_active,
    })
    setEmployees((prev) =>
      prev.map((e) => (e.id === employee.id ? (updated as Employee) : e))
    )
  }

  const columns: ColumnDef<Employee>[] = [
    {
      accessorKey: 'full_name',
      header: 'Empleado',
      cell: ({ row }) => {
        const emp = row.original
        const initials = emp.full_name
          .split(' ')
          .map((n) => n[0])
          .slice(0, 2)
          .join('')
          .toUpperCase()
        return (
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-xs font-semibold"
              style={{ backgroundColor: emp.color ?? '#6366f1' }}
            >
              {initials}
            </div>
            <div>
              <p className="font-medium text-foreground text-sm">{emp.full_name}</p>
              <p className="text-xs text-muted-foreground">{getRoleLabel(emp.role)}</p>
            </div>
          </div>
        )
      },
    },
    {
      accessorKey: 'phone',
      header: 'Contacto',
      cell: ({ row }) => (
        <div className="space-y-0.5">
          {row.original.phone && (
            <p className="text-xs text-muted-foreground">{row.original.phone}</p>
          )}
          {row.original.email && (
            <p className="text-xs text-muted-foreground">{row.original.email}</p>
          )}
          {!row.original.phone && !row.original.email && (
            <span className="text-xs text-muted-foreground">—</span>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'compensation_type',
      header: 'Compensación',
      cell: ({ row }) => (
        <span className={`text-xs font-medium ${getCompensationColor(row.original.compensation_type)}`}>
          {getCompensationLabel(row.original)}
        </span>
      ),
    },
    {
      accessorKey: 'is_active',
      header: 'Estado',
      cell: ({ row }) => (
        <button onClick={() => handleToggleActive(row.original)}>
          <Badge
            variant="outline"
            className={`text-xs cursor-pointer transition-colors ${
              row.original.is_active
                ? 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10'
                : 'text-muted-foreground border-border'
            }`}
          >
            <Circle
              size={6}
              className={`mr-1.5 fill-current ${
                row.original.is_active ? 'text-emerald-400' : 'text-muted-foreground'
              }`}
            />
            {row.original.is_active ? 'Activo' : 'Inactivo'}
          </Badge>
        </button>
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

  const active = employees.filter((e) => e.is_active).length
  const byType = {
    commission: employees.filter((e) => e.compensation_type === 'commission').length,
    salary:     employees.filter((e) => e.compensation_type === 'salary').length,
    rent:       employees.filter((e) => e.compensation_type === 'rent').length,
    mixed:      employees.filter((e) => e.compensation_type === 'mixed').length,
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Empleados</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {employees.length} empleados · {active} activos
          </p>
        </div>
        <Button
          className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 h-9"
          onClick={openCreate}
        >
          <Plus size={15} />
          Añadir empleado
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Comisión', value: byType.commission, color: 'text-emerald-400', bg: 'bg-emerald-400/10', border: 'border-emerald-400/30' },
          { label: 'Salario',  value: byType.salary,     color: 'text-blue-400',    bg: 'bg-blue-400/10',    border: 'border-blue-400/30' },
          { label: 'Renta',    value: byType.rent,       color: 'text-amber-400',   bg: 'bg-amber-400/10',   border: 'border-amber-400/30' },
          { label: 'Mixto',    value: byType.mixed,      color: 'text-purple-400',  bg: 'bg-purple-400/10',  border: 'border-purple-400/30' },
        ].map((stat) => (
          <div key={stat.label} className={`${stat.bg} border ${stat.border} rounded-lg p-4`}>
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className={`text-2xl font-semibold mt-1 ${stat.color}`}>{stat.value}</p>
          </div>
        ))}
      </div>

      {/* Tabla */}
      <DataTable
        columns={columns}
        data={employees}
        searchKey="full_name"
        searchPlaceholder="Buscar empleado..."
      />

      {/* Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-border sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <UserCog size={16} className="text-primary" />
              {editing ? 'Editar empleado' : 'Nuevo empleado'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-2">
            {/* Nombre */}
            {/* PIN POS */}
        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-muted-foreground">
            PIN de acceso al POS
          </Label>
          <Input
            type="password"
            value={form.pos_pin}
           onChange={(e) => {
              const val = e.target.value.replace(/\D/g, '').slice(0, 4)
              setField('pos_pin', val)
            }}
            placeholder="4 dígitos numéricos"
           maxLength={4}
            className="bg-background border-border tracking-widest text-center text-lg"
          />
  {form.pos_pin && form.pos_pin.length < 4 && (
    <p className="text-xs text-amber-400">El PIN debe tener exactamente 4 dígitos</p>
  )}
  {form.pos_pin && form.pos_pin.length === 4 && (
    <p className="text-xs text-emerald-400">✓ PIN válido</p>
  )}
</div>
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Nombre completo *
              </Label>
              <Input
                value={form.full_name}
                onChange={(e) => setField('full_name', e.target.value)}
                placeholder="Ej: Carlos Mendoza"
                className="bg-background border-border"
                required
              />
            </div>

            {/* Contacto */}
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
                  placeholder="empleado@email.com"
                  className="bg-background border-border"
                />
              </div>
            </div>

            {/* Rol */}
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Rol
              </Label>
              <div className="grid grid-cols-4 gap-2">
                {(['owner', 'admin', 'barber','manicurist', 'staff'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setField('role', r)}
                    style={form.role === r ? SELECTED_STYLE : {}}
                    className={`px-3 py-2 rounded-md text-xs border transition-colors ${
                      form.role === r
                        ? 'font-semibold'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {getRoleLabel(r)}
                  </button>
                ))}
              </div>
            </div>

            {/* Tipo de compensación */}
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Modelo de compensación
              </Label>
              <div className="grid grid-cols-4 gap-2">
                {(['salary', 'commission', 'rent', 'mixed'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setField('compensation_type', t)}
                    style={form.compensation_type === t ? SELECTED_STYLE : {}}
                    className={`px-3 py-2 rounded-md text-xs border transition-colors ${
                      form.compensation_type === t
                        ? 'font-semibold'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {{ salary: 'Salario', commission: 'Comisión', rent: 'Renta', mixed: 'Mixto' }[t]}
                  </button>
                ))}
              </div>
            </div>

            {/* Campos dinámicos */}
            <div className="grid grid-cols-2 gap-3">
              {(form.compensation_type === 'salary' || form.compensation_type === 'mixed') && (
                <div className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                    Salario base
                  </Label>
                  <Input
                    type="number"
                    value={form.salary_amount}
                    onChange={(e) => setField('salary_amount', e.target.value)}
                    placeholder="0"
                    min="0"
                    className="bg-background border-border"
                  />
                </div>
              )}
              {(form.compensation_type === 'commission' || form.compensation_type === 'mixed') && (
                <div className="space-y-1.5">
                  <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                    Comisión (%)
                  </Label>
                  <Input
                    type="number"
                    value={form.commission_pct}
                    onChange={(e) => setField('commission_pct', e.target.value)}
                    placeholder="0"
                    min="0"
                    max="100"
                    className="bg-background border-border"
                  />
                </div>
              )}
              {form.compensation_type === 'rent' && (
                <>
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                      Monto de renta
                    </Label>
                    <Input
                      type="number"
                      value={form.rent_amount}
                      onChange={(e) => setField('rent_amount', e.target.value)}
                      placeholder="0"
                      min="0"
                      className="bg-background border-border"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                      Frecuencia
                    </Label>
                    <div className="grid grid-cols-3 gap-1">
                      {(['daily', 'weekly', 'monthly'] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setField('rent_frequency', f)}
                          style={form.rent_frequency === f ? SELECTED_STYLE : {}}
                          className={`py-2 rounded-md text-xs border transition-colors ${
                            form.rent_frequency === f
                              ? 'font-semibold'
                              : 'border-border text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {{ daily: 'Día', weekly: 'Sem', monthly: 'Mes' }[f]}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Color */}
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Color en agenda
              </Label>
              <div className="flex gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setField('color', c)}
                    className={`w-7 h-7 rounded-full transition-transform hover:scale-110 ${
                      form.color === c
                        ? 'ring-2 ring-offset-2 ring-offset-card ring-white scale-110'
                        : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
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
                  : editing ? 'Guardar cambios' : 'Crear empleado'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}