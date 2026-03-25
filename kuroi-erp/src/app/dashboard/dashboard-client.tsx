// src/app/dashboard/dashboard-client.tsx
'use client'

import { useState, useTransition } from 'react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, BarChart, Bar, Legend
} from 'recharts'
import {
  TrendingUp, TrendingDown, Users, Scissors,
  Package, UserCog, CheckCircle, XCircle, Clock,
  AlertCircle, Plus, Trash2, Wallet, Filter, X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle
} from '@/components/ui/dialog'
import {
  getDashboardStats,
  createExpense,
  deleteExpense,
  type Period,
  type DataFilter,
  type DashboardFilters,
} from '@/lib/actions/dashboard'

type Stats = Awaited<ReturnType<typeof getDashboardStats>>
type FilterOptions = {
  employees: { id: string; full_name: string; color: string }[]
  services: { id: string; name: string }[]
  products: { id: string; name: string; category_id: string | null }[]
  categories: { id: string; name: string; type: string }[]
}

const PERIODS: { key: Period; label: string }[] = [
  { key: 'day',   label: 'Hoy' },
  { key: 'week',  label: 'Semana' },
  { key: 'month', label: 'Mes' },
  { key: 'year',  label: 'Año' },
]

const DATA_FILTERS: { key: DataFilter; label: string; icon: any }[] = [
  { key: 'all',      label: 'Todo',      icon: TrendingUp },
  { key: 'services', label: 'Servicios', icon: Scissors },
  { key: 'products', label: 'Productos', icon: Package },
]

const EXPENSE_CATEGORIES = [
  { key: 'rent',        label: 'Arriendo',  color: '#f97316' },
  { key: 'utilities',   label: 'Servicios', color: '#3b82f6' },
  { key: 'supplies',    label: 'Insumos',   color: '#8b5cf6' },
  { key: 'salary',      label: 'Nómina',    color: '#ec4899' },
  { key: 'maintenance', label: 'Mant.',     color: '#eab308' },
  { key: 'marketing',   label: 'Marketing', color: '#10b981' },
  { key: 'other',       label: 'Otro',      color: '#71717a' },
]

const SELECTED_STYLE = { backgroundColor: '#4ade80', borderColor: '#4ade80', color: '#052e16' }

export function DashboardClient({
  initialStats,
  filterOptions,
}: {
  initialStats: Stats
  filterOptions: FilterOptions
}) {
  const [stats, setStats] = useState<Stats>(initialStats)
  const [period, setPeriod] = useState<Period>('month')
  const [dataFilter, setDataFilter] = useState<DataFilter>('all')
  const [selectedEmployee, setSelectedEmployee] = useState('')
  const [selectedService, setSelectedService] = useState('')
  const [selectedProduct, setSelectedProduct] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [expenseOpen, setExpenseOpen] = useState(false)
  const [expenseLoading, setExpenseLoading] = useState(false)
  const [expenseForm, setExpenseForm] = useState({
    category: 'other', description: '', amount: '',
    date: new Date().toISOString().split('T')[0],
  })

  const fmt = (n: number) => `$${n.toLocaleString('es-CO')}`

  async function applyFilters(newFilters: Partial<DashboardFilters>) {
    const filters: DashboardFilters = {
      period,
      dataFilter,
      employeeId: selectedEmployee || undefined,
      serviceId: selectedService || undefined,
      productId: selectedProduct || undefined,
      categoryId: selectedCategory || undefined,
      ...newFilters,
    }
    startTransition(async () => {
      const newStats = await getDashboardStats(filters)
      setStats(newStats)
    })
  }

  function handlePeriodChange(p: Period) {
    setPeriod(p)
    applyFilters({ period: p })
  }

  function handleDataFilterChange(f: DataFilter) {
    setDataFilter(f)
    setSelectedService('')
    setSelectedProduct('')
    setSelectedCategory('')
    applyFilters({ dataFilter: f, serviceId: undefined, productId: undefined, categoryId: undefined })
  }

  function handleEmployeeChange(id: string) {
    setSelectedEmployee(id)
    applyFilters({ employeeId: id || undefined })
  }

  function handleServiceChange(id: string) {
    setSelectedService(id)
    applyFilters({ serviceId: id || undefined })
  }

  function handleProductChange(id: string) {
    setSelectedProduct(id)
    applyFilters({ productId: id || undefined })
  }

  function handleCategoryChange(id: string) {
    setSelectedCategory(id)
    applyFilters({ categoryId: id || undefined })
  }

  function clearFilters() {
    setSelectedEmployee('')
    setSelectedService('')
    setSelectedProduct('')
    setSelectedCategory('')
    applyFilters({
      employeeId: undefined,
      serviceId: undefined,
      productId: undefined,
      categoryId: undefined,
    })
  }

  const hasActiveFilters = selectedEmployee || selectedService || selectedProduct || selectedCategory

  async function handleCreateExpense(e: React.FormEvent) {
    e.preventDefault()
    setExpenseLoading(true)
    try {
      await createExpense({
        category: expenseForm.category,
        description: expenseForm.description,
        amount: parseFloat(expenseForm.amount),
        date: expenseForm.date,
      })
      const newStats = await getDashboardStats({ period, dataFilter })
      setStats(newStats)
      setExpenseOpen(false)
      setExpenseForm({ category: 'other', description: '', amount: '', date: new Date().toISOString().split('T')[0] })
    } finally {
      setExpenseLoading(false)
    }
  }

  async function handleDeleteExpense(id: string) {
    await deleteExpense(id)
    const newStats = await getDashboardStats({ period, dataFilter })
    setStats(newStats)
  }

  const periodLabel = PERIODS.find((p) => p.key === period)?.label ?? 'Mes'
  const productCategories = filterOptions.categories.filter((c) => ['product', 'both'].includes(c.type))

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Rendimiento del negocio</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Período */}
          <div className="flex items-center gap-1 bg-card border border-border rounded-lg p-1">
            {PERIODS.map((p) => (
              <button
                key={p.key}
                onClick={() => handlePeriodChange(p.key)}
                style={period === p.key ? SELECTED_STYLE : {}}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  period === p.key ? '' : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          {/* Filtros avanzados */}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs transition-colors ${
              hasActiveFilters
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <Filter size={13} />
            Filtros
            {hasActiveFilters && (
              <span className="w-4 h-4 rounded-full bg-primary text-primary-foreground text-[9px] flex items-center justify-center font-bold">
                {[selectedEmployee, selectedService, selectedProduct, selectedCategory].filter(Boolean).length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Panel de filtros */}
      {showFilters && (
        <div className="bg-card border border-border rounded-lg p-4 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-foreground">Filtros avanzados</p>
            {hasActiveFilters && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive transition-colors"
              >
                <X size={12} /> Limpiar filtros
              </button>
            )}
          </div>

          {/* Tipo de datos */}
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Ver datos de</p>
            <div className="flex gap-2">
              {DATA_FILTERS.map((f) => {
                const Icon = f.icon
                return (
                  <button
                    key={f.key}
                    onClick={() => handleDataFilterChange(f.key)}
                    style={dataFilter === f.key ? SELECTED_STYLE : {}}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-md text-xs border transition-colors ${
                      dataFilter === f.key ? 'font-semibold' : 'border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon size={12} />
                    {f.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Filtro empleado */}
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Empleado</p>
              <select
                value={selectedEmployee}
                onChange={(e) => handleEmployeeChange(e.target.value)}
                className="w-full h-9 px-2 rounded-md border border-border text-sm"
                style={{ backgroundColor: 'hsl(0,0%,9%)', color: 'white', colorScheme: 'dark' }}
              >
                <option value="">Todos los empleados</option>
                {filterOptions.employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                ))}
              </select>
            </div>

            {/* Filtro servicio — solo si no es productos */}
            {dataFilter !== 'products' && (
              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Servicio</p>
                <select
                  value={selectedService}
                  onChange={(e) => handleServiceChange(e.target.value)}
                  className="w-full h-9 px-2 rounded-md border border-border text-sm"
                  style={{ backgroundColor: 'hsl(0,0%,9%)', color: 'white', colorScheme: 'dark' }}
                >
                  <option value="">Todos los servicios</option>
                  {filterOptions.services.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Filtro producto — solo si no es servicios */}
            {dataFilter !== 'services' && (
              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Producto</p>
                <select
                  value={selectedProduct}
                  onChange={(e) => handleProductChange(e.target.value)}
                  className="w-full h-9 px-2 rounded-md border border-border text-sm"
                  style={{ backgroundColor: 'hsl(0,0%,9%)', color: 'white', colorScheme: 'dark' }}
                >
                  <option value="">Todos los productos</option>
                  {filterOptions.products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>
            )}

            {/* Filtro categoría — solo para productos */}
            {dataFilter !== 'services' && productCategories.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">Categoría</p>
                <select
                  value={selectedCategory}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full h-9 px-2 rounded-md border border-border text-sm"
                  style={{ backgroundColor: 'hsl(0,0%,9%)', color: 'white', colorScheme: 'dark' }}
                >
                  <option value="">Todas las categorías</option>
                  {productCategories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>
      )}

      {isPending && (
        <p className="text-xs text-muted-foreground animate-pulse">Actualizando datos...</p>
      )}

      {/* Tarjetas principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: `Servicios — ${periodLabel}`, value: fmt(stats.serviceRevenue), icon: Scissors, color: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20', hidden: dataFilter === 'products' },
          { label: `Productos — ${periodLabel}`, value: fmt(stats.productRevenue), icon: Package, color: 'text-blue-400', bg: 'bg-blue-400/10', border: 'border-blue-400/20', hidden: dataFilter === 'services' },
          { label: `Egresos — ${periodLabel}`, value: fmt(stats.totalExpenses), icon: TrendingDown, color: 'text-destructive', bg: 'bg-destructive/10', border: 'border-destructive/20', hidden: false },
          { label: `Utilidad — ${periodLabel}`, value: fmt(stats.profit), icon: Wallet, color: stats.profit >= 0 ? 'text-emerald-400' : 'text-destructive', bg: stats.profit >= 0 ? 'bg-emerald-400/10' : 'bg-destructive/10', border: stats.profit >= 0 ? 'border-emerald-400/20' : 'border-destructive/20', hidden: false },
        ].filter((c) => !c.hidden).map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className={`${card.bg} border ${card.border} rounded-lg p-5`}>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs uppercase tracking-widest text-muted-foreground">{card.label}</p>
                <Icon size={14} className={card.color} />
              </div>
              <p className={`text-2xl font-semibold ${card.color}`}>{card.value}</p>
            </div>
          )
        })}
      </div>

      {/* Stats citas */}
      {dataFilter !== 'products' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Total citas', value: stats.appointments.total, color: 'text-foreground' },
            { label: 'Completadas', value: stats.appointments.byStatus.completed, color: 'text-emerald-400' },
            { label: 'Programadas', value: stats.appointments.byStatus.scheduled, color: 'text-blue-400' },
            { label: 'Confirmadas', value: stats.appointments.byStatus.confirmed, color: 'text-blue-400' },
            { label: 'Canceladas', value: stats.appointments.byStatus.cancelled, color: 'text-muted-foreground' },
            { label: 'No asistió', value: stats.appointments.byStatus.no_show, color: 'text-destructive' },
          ].map((s) => (
            <div key={s.label} className="bg-card border border-border rounded-lg p-3 text-center">
              <p className="text-xs text-muted-foreground mb-1">{s.label}</p>
              <p className={`text-xl font-semibold ${s.color}`}>{s.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Gráfica */}
      <div className="bg-card border border-border rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-1 h-4 rounded-full bg-primary" />
          <h2 className="text-sm font-medium">Ingresos — {periodLabel}</h2>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={stats.chartData}>
            <defs>
              <linearGradient id="srvGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="prdGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="expGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#71717a" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#71717a" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(0,0%,16%)" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#888' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#888' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
            <Tooltip
              contentStyle={{ backgroundColor: 'hsl(0,0%,9%)', border: '1px solid hsl(0,0%,16%)', borderRadius: '6px', fontSize: '12px' }}
              formatter={(value) => [`$${Number(value).toLocaleString('es-CO')}`, '']}
            />
            <Legend wrapperStyle={{ fontSize: '12px', color: '#888' }} />
            {dataFilter !== 'products' && (
              <Area type="monotone" dataKey="services" name="Servicios" stroke="#ef4444" strokeWidth={2} fill="url(#srvGrad)" />
            )}
            {dataFilter !== 'services' && (
              <Area type="monotone" dataKey="products" name="Productos" stroke="#3b82f6" strokeWidth={2} fill="url(#prdGrad)" />
            )}
            <Area type="monotone" dataKey="expenses" name="Egresos" stroke="#71717a" strokeWidth={2} fill="url(#expGrad)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Top servicios + Top productos + Top empleados */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Top servicios */}
        {dataFilter !== 'products' && (
          <div className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-4 rounded-full bg-primary" />
              <h2 className="text-sm font-medium">Top servicios</h2>
            </div>
            {stats.topServices.length === 0 ? (
              <div className="flex flex-col items-center py-8">
                <Scissors size={28} className="text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">Sin datos</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.topServices.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-muted-foreground w-4">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-foreground truncate">{s.name}</p>
                        <p className="text-xs text-muted-foreground ml-2 shrink-0">{s.count}×</p>
                      </div>
                      <p className="text-xs text-primary">{fmt(s.revenue)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Top productos */}
        {dataFilter !== 'services' && (
          <div className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-4 rounded-full bg-blue-400" />
              <h2 className="text-sm font-medium">Top productos</h2>
            </div>
            {stats.topProducts.length === 0 ? (
              <div className="flex flex-col items-center py-8">
                <Package size={28} className="text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">Sin ventas de productos</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.topProducts.map((p, i) => (
                  <div key={p.name} className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-muted-foreground w-4">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-foreground truncate">{p.name}</p>
                        <p className="text-xs text-muted-foreground ml-2 shrink-0">{p.count}×</p>
                      </div>
                      <p className="text-xs text-blue-400">{fmt(p.revenue)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Top empleados */}
        {dataFilter !== 'products' && (
          <div className="bg-card border border-border rounded-lg p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-1 h-4 rounded-full bg-emerald-400" />
              <h2 className="text-sm font-medium">Rendimiento empleados</h2>
            </div>
            {stats.topEmployees.length === 0 ? (
              <div className="flex flex-col items-center py-8">
                <UserCog size={28} className="text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">Sin datos</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.topEmployees.map((emp, i) => {
                  const maxRevenue = stats.topEmployees[0]?.revenue || 1
                  const pct = Math.round((emp.revenue / maxRevenue) * 100)
                  return (
                    <div key={emp.name} className="flex items-center gap-3">
                      <span className="text-xs font-semibold text-muted-foreground w-4">{i + 1}</span>
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                        style={{ backgroundColor: emp.color }}
                      >
                        {emp.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <p className="text-sm text-foreground truncate">{emp.name}</p>
                          <p className="text-xs font-medium text-primary ml-2 shrink-0">{fmt(emp.revenue)}</p>
                        </div>
                        <div className="h-1 bg-secondary rounded-full overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: emp.color }} />
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">{emp.count} servicios</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Egresos */}
      <div className="bg-card border border-border rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="w-1 h-4 rounded-full bg-destructive" />
            <h2 className="text-sm font-medium">Egresos — {periodLabel}</h2>
            <span className="text-xs text-destructive font-medium">{fmt(stats.totalExpenses)}</span>
          </div>
          <Button
            size="sm"
            onClick={() => setExpenseOpen(true)}
            className="bg-destructive/20 hover:bg-destructive/30 text-destructive border border-destructive/30 h-8 text-xs gap-1.5"
          >
            <Plus size={13} />
            Registrar egreso
          </Button>
        </div>

        {Object.keys(stats.expensesByCategory).length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
            {Object.entries(stats.expensesByCategory).map(([key, amount]) => {
              const cat = EXPENSE_CATEGORIES.find((c) => c.key === key)
              return (
                <div key={key} className="bg-secondary/40 rounded-md p-2.5 border border-border">
                  <p className="text-xs text-muted-foreground">{cat?.label ?? key}</p>
                  <p className="text-sm font-medium text-foreground">{fmt(amount)}</p>
                </div>
              )
            })}
          </div>
        )}

        {stats.expenses.length === 0 ? (
          <div className="flex flex-col items-center py-8">
            <TrendingDown size={28} className="text-muted-foreground/30 mb-2" />
            <p className="text-sm text-muted-foreground">Sin egresos en este período</p>
          </div>
        ) : (
          <div className="space-y-2">
            {stats.expenses.map((expense: any) => {
              const cat = EXPENSE_CATEGORIES.find((c) => c.key === expense.category)
              return (
                <div key={expense.id} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: cat?.color ?? '#71717a' }} />
                    <div>
                      <p className="text-sm text-foreground">{expense.description}</p>
                      <p className="text-xs text-muted-foreground">{cat?.label ?? expense.category} · {expense.date}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <p className="text-sm font-medium text-destructive">-{fmt(expense.amount)}</p>
                    <button onClick={() => handleDeleteExpense(expense.id)} className="text-muted-foreground hover:text-destructive transition-colors">
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Modal egreso */}
      <Dialog open={expenseOpen} onOpenChange={setExpenseOpen}>
        <DialogContent className="bg-card border-border sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <TrendingDown size={16} className="text-destructive" />
              Registrar egreso
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateExpense} className="space-y-4 mt-2">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">Categoría *</Label>
              <div className="grid grid-cols-4 gap-1.5">
                {EXPENSE_CATEGORIES.map((cat) => (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setExpenseForm((p) => ({ ...p, category: cat.key }))}
                    style={expenseForm.category === cat.key ? SELECTED_STYLE : {}}
                    className={`py-2 rounded-md text-xs border transition-colors ${
                      expenseForm.category === cat.key ? 'font-semibold' : 'border-border text-muted-foreground'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">Descripción *</Label>
              <Input value={expenseForm.description} onChange={(e) => setExpenseForm((p) => ({ ...p, description: e.target.value }))} placeholder="Ej: Pago arriendo local" className="bg-background border-border" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">Monto *</Label>
                <Input type="number" value={expenseForm.amount} onChange={(e) => setExpenseForm((p) => ({ ...p, amount: e.target.value }))} placeholder="0" min="0" className="bg-background border-border" required />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs uppercase tracking-widest text-muted-foreground">Fecha *</Label>
                <Input type="date" value={expenseForm.date} onChange={(e) => setExpenseForm((p) => ({ ...p, date: e.target.value }))} className="bg-background border-border [color-scheme:dark]" required />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" className="flex-1 border-border" onClick={() => setExpenseOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={expenseLoading} className="flex-1 bg-destructive hover:bg-destructive/90 text-white">
                {expenseLoading ? 'Registrando...' : 'Registrar'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}