// src/app/dashboard/payroll/payroll-client.tsx
'use client'

import { useState, useTransition } from 'react'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'
import { DollarSign, CheckCircle, Clock, ChevronDown, ChevronUp, History } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getPayrollData, markAsPaid, type PayrollPeriod } from '@/lib/actions/payroll'
import { getRoleLabel } from '@/lib/compensation'

type PayrollItem = Awaited<ReturnType<typeof getPayrollData>>[0]

const PERIODS: { key: PayrollPeriod; label: string }[] = [
  { key: 'daily',    label: 'Diario' },
  { key: 'weekly',   label: 'Semanal' },
  { key: 'biweekly', label: 'Quincenal' },
  { key: 'monthly',  label: 'Mensual' },
]

const SELECTED_STYLE = { backgroundColor: '#4ade80', borderColor: '#4ade80', color: '#052e16' }

export function PayrollClient({
  initialPayroll,
  initialHistory,
}: {
  initialPayroll: PayrollItem[]
  initialHistory: any[]
}) {
  const [period, setPeriod] = useState<PayrollPeriod>('monthly')
  const [payroll, setPayroll] = useState(initialPayroll)
  const [history, setHistory] = useState(initialHistory)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [payingId, setPayingId] = useState<string | null>(null)
  const [showHistory, setShowHistory] = useState(false)
  const [isPending, startTransition] = useTransition()

  const fmt = (n: number) => `$${n.toLocaleString('es-CO')}`

  async function handlePeriodChange(p: PayrollPeriod) {
    setPeriod(p)
    startTransition(async () => {
      const data = await getPayrollData(p)
      setPayroll(data)
    })
  }

  async function handleMarkPaid(item: PayrollItem) {
    setPayingId(item.employee.id)
    try {
      await markAsPaid({
        employeeId: item.employee.id,
        periodType: period,
        periodStart: item.periodStart,
        periodEnd: item.periodEnd,
        servicesCount: item.servicesCount,
        servicesRevenue: item.servicesRevenue,
        commissionAmount: item.employee.compensation_type === 'commission'
          ? item.amountToPay
          : item.employee.compensation_type === 'mixed'
          ? (item.servicesRevenue * item.employee.commission_pct) / 100
          : 0,
        salaryAmount: ['salary', 'mixed'].includes(item.employee.compensation_type)
          ? item.employee.salary_amount
          : 0,
        rentAmount: item.employee.compensation_type === 'rent' ? item.amountToPay : 0,
        totalToPay: item.amountToPay,
      })
      // Refrescar historial
      const { getPayrollHistory } = await import('@/lib/actions/payroll')
      const newHistory = await getPayrollHistory()
      setHistory(newHistory)
    } finally {
      setPayingId(null)
    }
  }

  const totalToPay = payroll.reduce((sum, p) => sum + p.amountToPay, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Nómina</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Cálculo de pagos por período
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowHistory(!showHistory)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs transition-colors ${
              showHistory
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <History size={13} />
            Historial
          </button>
        </div>
      </div>

      {/* Selector de período */}
      <div className="flex items-center gap-1 bg-card border border-border rounded-lg p-1 w-fit">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            onClick={() => handlePeriodChange(p.key)}
            style={period === p.key ? SELECTED_STYLE : {}}
            className={`px-4 py-1.5 rounded-md text-xs font-medium transition-colors ${
              period === p.key ? '' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {isPending && (
        <p className="text-xs text-muted-foreground animate-pulse">Calculando nómina...</p>
      )}

      {/* Resumen total */}
      <div className="bg-primary/10 border border-primary/20 rounded-lg p-4 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground">
            Total a pagar — {PERIODS.find((p) => p.key === period)?.label}
          </p>
          <p className="text-2xl font-semibold text-primary mt-1">{fmt(totalToPay)}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">{payroll.length} empleados</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            {payroll.reduce((sum, p) => sum + p.servicesCount, 0)} servicios en el período
          </p>
        </div>
      </div>

      {/* Lista de empleados */}
      <div className="space-y-3">
        {payroll.map((item) => {
          const isExpanded = expandedId === item.employee.id
          const initials = item.employee.full_name
            .split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()

          return (
            <div
              key={item.employee.id}
              className="bg-card border border-border rounded-lg overflow-hidden"
            >
              {/* Header del empleado */}
              <div
                className="flex items-center gap-4 p-4 cursor-pointer hover:bg-secondary/20 transition-colors"
                onClick={() => setExpandedId(isExpanded ? null : item.employee.id)}
              >
                {/* Avatar */}
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                  style={{ backgroundColor: item.employee.color ?? '#6366f1' }}
                >
                  {initials}
                </div>

                {/* Info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">{item.employee.full_name}</p>
                    <span className="text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                      {getRoleLabel(item.employee.role)}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.breakdown}</p>
                </div>

                {/* Servicios */}
                <div className="text-center hidden sm:block">
                  <p className="text-lg font-semibold text-foreground">{item.servicesCount}</p>
                  <p className="text-xs text-muted-foreground">servicios</p>
                </div>

                {/* Revenue */}
                <div className="text-center hidden sm:block">
                  <p className="text-sm font-medium text-muted-foreground">{fmt(item.servicesRevenue)}</p>
                  <p className="text-xs text-muted-foreground">facturado</p>
                </div>

                {/* A pagar */}
                <div className="text-right">
                  <p className="text-lg font-semibold text-primary">{fmt(item.amountToPay)}</p>
                  <p className="text-xs text-muted-foreground">a pagar</p>
                </div>

                {/* Chevron */}
                <div className="text-muted-foreground">
                  {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </div>
              </div>

              {/* Detalle expandido */}
              {isExpanded && (
                <div className="border-t border-border p-4 bg-secondary/10 space-y-4">
                  {/* Desglose de servicios */}
                  {item.services.length > 0 ? (
                    <div>
                      <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                        Servicios realizados
                      </p>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {item.services.map((s, i) => (
                          <div key={i} className="flex justify-between text-sm">
                            <span className="text-muted-foreground">{s.name}</span>
                            <span className="text-foreground">{fmt(s.total)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">Sin servicios en este período</p>
                  )}

                  {/* Resumen financiero */}
                  <div className="bg-card rounded-lg p-3 border border-border space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Total facturado</span>
                      <span className="text-foreground">{fmt(item.servicesRevenue)}</span>
                    </div>
                    {item.tipsTotal > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Propinas</span>
                        <span className="text-amber-400">{fmt(item.tipsTotal)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-semibold border-t border-border pt-1.5">
                      <span className="text-foreground">A pagar ({item.breakdown})</span>
                      <span className="text-primary">{fmt(item.amountToPay)}</span>
                    </div>
                  </div>

                  {/* Botón pagar */}
                  <Button
                    onClick={() => handleMarkPaid(item)}
                    disabled={payingId === item.employee.id || item.servicesCount === 0 && item.employee.compensation_type === 'commission'}
                    className="w-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 gap-2"
                  >
                    <CheckCircle size={14} />
                    {payingId === item.employee.id ? 'Registrando...' : `Marcar como pagado — ${fmt(item.amountToPay)}`}
                  </Button>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Historial de pagos */}
      {showHistory && (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-4 border-b border-border">
            <p className="text-sm font-medium text-foreground">Historial de pagos</p>
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: '400px' }}>
            {history.length === 0 ? (
              <div className="flex flex-col items-center py-10">
                <Clock size={28} className="text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">Sin pagos registrados</p>
              </div>
            ) : (
              history.map((record: any) => (
                <div key={record.id} className="flex items-center gap-4 p-4 border-b border-border last:border-0">
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                    style={{ backgroundColor: record.employee?.color ?? '#6366f1' }}
                  >
                    {record.employee?.full_name?.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground">{record.employee?.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {PERIODS.find((p) => p.key === record.period_type)?.label} ·{' '}
                      {record.period_start} → {record.period_end}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-emerald-400">{fmt(record.total_to_pay)}</p>
                    <p className="text-xs text-muted-foreground">
                      {record.paid_at
                        ? format(new Date(record.paid_at), "d MMM yyyy", { locale: es })
                        : '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-emerald-400">
                    <CheckCircle size={12} />
                    Pagado
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  )
}