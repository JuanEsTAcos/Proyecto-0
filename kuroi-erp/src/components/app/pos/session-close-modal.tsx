// src/components/app/pos/session-close-modal.tsx
'use client'

import { useState, useRef } from 'react'
import { LogOut, TrendingUp, ShoppingBag, Wallet, Download, Printer } from 'lucide-react'
import { closePosSession, getSessionStats, getSessionDetail } from '@/lib/actions/pos'
import { generateSessionPDF } from '@/lib/session-pdf'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { PosSession, Employee } from '@/lib/types'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

type Props = {
  session: PosSession
  employee: Employee
  onClosed: () => void
  onCancel: () => void
}

const METHOD_LABELS: Record<string, string> = {
  cash: '💵 Efectivo',
  card: '💳 Tarjeta',
  transfer: '🏦 Transferencia',
  nequi: '📱 Nequi',
  daviplata: '📲 Daviplata',
  other: '💰 Otro',
}

export function SessionCloseModal({ session, employee, onClosed, onCancel }: Props) {
  const [step, setStep] = useState<'confirm' | 'stats'>('confirm')
  const [closingNotes, setClosingNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [stats, setStats] = useState<any>(null)
  const [sessionDetail, setSessionDetail] = useState<any>(null)
  const printRef = useRef<HTMLDivElement>(null)

  const fmt = (n: number) => `$${n.toLocaleString('es-CO')}`
  const openedAt = format(parseISO(session.opened_at), "hh:mm a 'del' d 'de' MMMM", { locale: es })

  async function handleClose() {
    setLoading(true)
    try {
      const [sessionStats, detail] = await Promise.all([
        getSessionStats(session.id),
        getSessionDetail(session.id),
      ])
      await closePosSession(session.id, closingNotes)
      setStats(sessionStats)
      setSessionDetail({
        ...detail,
        session: {
          ...detail.session,
          closed_at: new Date().toISOString(),
          closing_notes: closingNotes,
        }
      })
      setStep('stats')
    } finally {
      setLoading(false)
    }
  }

  function handleDownloadPDF() {
    if (!sessionDetail) return
    const doc = generateSessionPDF(sessionDetail)
    doc.save(`sesion-${session.id.slice(0, 8)}-${format(new Date(), 'yyyy-MM-dd')}.pdf`)
  }

  function handlePrint() {
    if (!sessionDetail) return
    const doc = generateSessionPDF(sessionDetail)
    doc.autoPrint()
    window.open(doc.output('bloburl'), '_blank')
  }

  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 9998, backgroundColor: 'rgba(0,0,0,0.7)' }}
        onClick={onCancel}
      />
      <div
        style={{
          position: 'fixed', left: '50%', top: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 9999, width: '100%', maxWidth: '480px',
          backgroundColor: 'hsl(0,0%,9%)',
          border: '1px solid hsl(0,0%,16%)',
          borderRadius: '12px', padding: '24px',
          maxHeight: '90vh', overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {step === 'confirm' ? (
          <>
            <div className="flex items-center gap-3 mb-5">
              <div
                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                style={{ backgroundColor: employee.color ?? '#6366f1' }}
              >
                {employee.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">{employee.full_name}</p>
                <p className="text-xs text-muted-foreground">Sesión abierta desde {openedAt}</p>
              </div>
            </div>

            <div className="bg-amber-400/10 border border-amber-400/30 rounded-lg p-3 mb-4">
              <p className="text-xs text-amber-400 font-medium">¿Cerrar sesión del POS?</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Se generará un resumen completo de todas las ventas del turno en PDF
              </p>
            </div>

            <div className="space-y-1.5 mb-5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground">
                Notas de cierre (opcional)
              </Label>
              <Input
                value={closingNotes}
                onChange={(e) => setClosingNotes(e.target.value)}
                placeholder="Ej: Turno sin novedades"
                className="bg-background border-border"
              />
            </div>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1 border-border" onClick={onCancel}>
                Cancelar
              </Button>
              <Button
                onClick={handleClose}
                disabled={loading}
                className="flex-1 bg-destructive hover:bg-destructive/90 text-white gap-2"
              >
                <LogOut size={14} />
                {loading ? 'Cerrando...' : 'Cerrar sesión'}
              </Button>
            </div>
          </>
        ) : (
          <>
            {/* Éxito */}
            <div className="text-center mb-5">
              <div className="w-12 h-12 rounded-full bg-emerald-400/20 border-2 border-emerald-400/30 flex items-center justify-center mx-auto mb-3">
                <LogOut size={20} className="text-emerald-400" />
              </div>
              <h2 className="text-base font-semibold text-foreground">Sesión cerrada</h2>
              <p className="text-xs text-muted-foreground mt-1">
                Resumen del turno de {employee.full_name.split(' ')[0]}
              </p>
            </div>

            {/* Stats principales */}
            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                { label: 'Órdenes', value: stats?.totalOrders ?? 0, icon: ShoppingBag, color: 'text-blue-400' },
                { label: 'Ingresos', value: fmt(stats?.totalRevenue ?? 0), icon: TrendingUp, color: 'text-emerald-400' },
                { label: 'Propinas', value: fmt(stats?.totalTips ?? 0), icon: Wallet, color: 'text-amber-400' },
              ].map((s) => {
                const Icon = s.icon
                return (
                  <div key={s.label} className="bg-secondary/40 rounded-lg p-3 text-center border border-border">
                    <Icon size={14} className={`${s.color} mx-auto mb-1`} />
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                    <p className={`text-sm font-semibold ${s.color}`}>{s.value}</p>
                  </div>
                )
              })}
            </div>

            {/* Métodos de pago */}
            {stats?.paymentsByMethod && Object.keys(stats.paymentsByMethod).length > 0 && (
              <div className="bg-secondary/30 rounded-lg p-3 mb-4 border border-border">
                <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  Por método de pago
                </p>
                <div className="space-y-1.5">
                  {Object.entries(stats.paymentsByMethod).map(([method, amount]) => (
                    <div key={method} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{METHOD_LABELS[method] ?? method}</span>
                      <span className="text-foreground font-medium">{fmt(amount as number)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top items vendidos */}
            {sessionDetail?.itemsSummary?.length > 0 && (
              <div className="bg-secondary/30 rounded-lg p-3 mb-4 border border-border">
                <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  Servicios y productos vendidos
                </p>
                <div className="space-y-1.5">
                  {sessionDetail.itemsSummary.slice(0, 5).map((item: any) => (
                    <div key={item.name} className="flex justify-between text-sm">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                          {item.type === 'service' ? 'Serv' : 'Prod'}
                        </span>
                        <span className="text-foreground truncate max-w-[160px]">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs text-muted-foreground">×{item.count}</span>
                        <span className="text-primary font-medium">{fmt(item.revenue)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Botones de exportación */}
            <div className="grid grid-cols-2 gap-2 mb-3">
              <Button
                variant="outline"
                className="border-border gap-2 text-sm"
                onClick={handlePrint}
              >
                <Printer size={14} />
                Imprimir
              </Button>
              <Button
                variant="outline"
                className="border-primary/40 text-primary hover:bg-primary/10 gap-2 text-sm"
                onClick={handleDownloadPDF}
              >
                <Download size={14} />
                Descargar PDF
              </Button>
            </div>

            <Button onClick={onClosed} className="w-full bg-primary hover:bg-primary/90">
              Ir al login del POS
            </Button>
          </>
        )}
      </div>
    </>
  )
}