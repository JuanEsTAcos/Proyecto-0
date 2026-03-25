// src/app/dashboard/sessions/sessions-client.tsx
'use client'

import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { Clock, TrendingUp, ShoppingBag, ChevronRight, Download, Printer, Trash2 } from 'lucide-react'
import { getSessionDetail, deleteSession } from '@/lib/actions/pos'
import { generateSessionPDF } from '@/lib/session-pdf'

type Props = { sessions: any[] }

const METHOD_LABELS: Record<string, string> = {
  cash: '💵 Efectivo',
  card: '💳 Tarjeta',
  transfer: '🏦 Transferencia',
  nequi: '📱 Nequi',
  daviplata: '📲 Daviplata',
  other: '💰 Otro',
}

export function SessionsClient({ sessions: initialSessions }: Props) {
  const [sessions, setSessions] = useState(initialSessions)
  const [selectedSession, setSelectedSession] = useState<any>(null)
  const [detail, setDetail] = useState<any>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const fmt = (n: number) => `$${n.toLocaleString('es-CO')}`

  async function handleSelectSession(session: any) {
    setSelectedSession(session)
    setLoadingDetail(true)
    try {
      const d = await getSessionDetail(session.id)
      setDetail(d)
    } finally {
      setLoadingDetail(false)
    }
  }

  async function handleDelete(sessionId: string) {
    setDeletingId(sessionId)
    try {
      await deleteSession(sessionId)
      setSessions((prev) => prev.filter((s) => s.id !== sessionId))
      if (selectedSession?.id === sessionId) {
        setSelectedSession(null)
        setDetail(null)
      }
    } finally {
      setDeletingId(null)
      setConfirmDeleteId(null)
    }
  }

  function handleDownloadPDF() {
    if (!detail) return
    const doc = generateSessionPDF(detail)
    doc.save(`sesion-${selectedSession.id.slice(0, 8)}-${format(new Date(), 'yyyy-MM-dd')}.pdf`)
  }

  function handlePrint() {
    if (!detail) return
    const doc = generateSessionPDF(detail)
    doc.autoPrint()
    window.open(doc.output('bloburl'), '_blank')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Historial de sesiones</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {sessions.length} sesiones registradas
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Lista de sesiones */}
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="p-4 border-b border-border">
            <p className="text-sm font-medium text-foreground">Sesiones</p>
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: '600px' }}>
            {sessions.length === 0 ? (
              <div className="flex flex-col items-center py-12">
                <Clock size={32} className="text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">Sin sesiones registradas</p>
              </div>
            ) : (
              sessions.map((session) => {
                const isSelected = selectedSession?.id === session.id
                const duration = session.closed_at
                  ? Math.round(
                      (new Date(session.closed_at).getTime() -
                        new Date(session.opened_at).getTime()) /
                        60000
                    )
                  : null

                return (
                  <div
                    key={session.id}
                    onClick={() => handleSelectSession(session)}
                    className={`group w-full text-left p-4 border-b border-border hover:bg-secondary/30 transition-colors flex items-center gap-3 cursor-pointer ${
                      isSelected ? 'bg-primary/5 border-l-2 border-l-primary' : ''
                    }`}
                  >
                    {/* Avatar */}
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: session.employee?.color ?? '#6366f1' }}
                    >
                      {session.employee?.full_name
                        ?.split(' ')
                        .map((n: string) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-foreground truncate">
                          {session.employee?.full_name ?? '—'}
                        </p>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                            session.status === 'open'
                              ? 'bg-emerald-400/10 text-emerald-400'
                              : 'bg-secondary text-muted-foreground'
                          }`}
                        >
                          {session.status === 'open' ? 'Abierta' : 'Cerrada'}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(session.opened_at), "d MMM yyyy - hh:mm a", { locale: es })}
                        {duration !== null && ` · ${duration} min`}
                      </p>
                      <div className="flex items-center gap-3 mt-0.5">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <ShoppingBag size={10} />
                          {session.total_orders} órdenes
                        </span>
                        <span className="text-xs text-primary font-medium flex items-center gap-1">
                          <TrendingUp size={10} />
                          {fmt(session.total_revenue)}
                        </span>
                      </div>
                    </div>

                    {/* Botón eliminar */}
                    {confirmDeleteId === session.id ? (
                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleDelete(session.id)}
                          disabled={deletingId === session.id}
                          className="text-[10px] px-2 py-1 rounded bg-destructive/20 text-destructive hover:bg-destructive/30 transition-colors font-medium"
                        >
                          {deletingId === session.id ? '...' : 'Sí'}
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="text-[10px] px-2 py-1 rounded border border-border text-muted-foreground hover:text-foreground transition-colors"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <div
                        onClick={(e) => {
                          e.stopPropagation()
                          setConfirmDeleteId(session.id)
                        }}
                        className="p-1 rounded text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100 shrink-0 cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </div>
                    )}

                    <ChevronRight size={14} className="text-muted-foreground shrink-0" />
                  </div>
                )
              })
            )}
          </div>
        </div>

        {/* Detalle de sesión */}
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          {!selectedSession ? (
            <div className="flex flex-col items-center justify-center h-full py-20">
              <ChevronRight size={32} className="text-muted-foreground/30 mb-2" />
              <p className="text-sm text-muted-foreground">
                Selecciona una sesión para ver el detalle
              </p>
            </div>
          ) : loadingDetail ? (
            <div className="flex items-center justify-center py-20">
              <p className="text-sm text-muted-foreground animate-pulse">Cargando detalle...</p>
            </div>
          ) : detail ? (
            <div className="overflow-y-auto" style={{ maxHeight: '600px' }}>
              {/* Header detalle */}
              <div className="p-4 border-b border-border">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center text-white text-xs font-bold"
                      style={{ backgroundColor: selectedSession.employee?.color ?? '#6366f1' }}
                    >
                      {selectedSession.employee?.full_name
                        ?.split(' ')
                        .map((n: string) => n[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {selectedSession.employee?.full_name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format(parseISO(selectedSession.opened_at), "d MMM yyyy", { locale: es })}
                        {selectedSession.closed_at && (
                          <>
                            {' · '}
                            {Math.round(
                              (new Date(selectedSession.closed_at).getTime() -
                                new Date(selectedSession.opened_at).getTime()) /
                                60000
                            )}{' '}
                            min
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handlePrint}
                      className="p-2 rounded-md border border-border text-muted-foreground hover:text-foreground transition-colors"
                      title="Imprimir"
                    >
                      <Printer size={14} />
                    </button>
                    <button
                      onClick={handleDownloadPDF}
                      className="p-2 rounded-md border border-primary/40 text-primary hover:bg-primary/10 transition-colors"
                      title="Descargar PDF"
                    >
                      <Download size={14} />
                    </button>
                  </div>
                </div>

                {/* Stats principales */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Órdenes', value: detail.completedOrders.length, color: 'text-blue-400' },
                    { label: 'Ingresos', value: fmt(detail.totalRevenue), color: 'text-emerald-400' },
                    { label: 'Propinas', value: fmt(detail.totalTips), color: 'text-amber-400' },
                  ].map((s) => (
                    <div key={s.label} className="bg-secondary/40 rounded-lg p-2.5 text-center">
                      <p className="text-xs text-muted-foreground">{s.label}</p>
                      <p className={`text-sm font-semibold ${s.color}`}>{s.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 space-y-4">
                {/* Métodos de pago */}
                {Object.keys(detail.paymentsByMethod).length > 0 && (
                  <div>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                      Métodos de pago
                    </p>
                    <div className="space-y-1.5">
                      {Object.entries(detail.paymentsByMethod).map(([method, amount]) => (
                        <div key={method} className="flex justify-between text-sm">
                          <span className="text-muted-foreground">
                            {METHOD_LABELS[method] ?? method}
                          </span>
                          <span className="text-foreground font-medium">
                            {fmt(amount as number)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Servicios y productos */}
                {detail.itemsSummary.length > 0 && (
                  <div>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                      Vendido en esta sesión
                    </p>
                    <div className="space-y-2">
                      {detail.itemsSummary.map((item: any) => (
                        <div key={item.name} className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                item.type === 'service'
                                  ? 'bg-primary/10 text-primary'
                                  : 'bg-blue-400/10 text-blue-400'
                              }`}
                            >
                              {item.type === 'service' ? 'Serv' : 'Prod'}
                            </span>
                            <span className="text-sm text-foreground">{item.name}</span>
                          </div>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="text-muted-foreground">×{item.count}</span>
                            <span className="text-primary font-medium">{fmt(item.revenue)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Órdenes completadas */}
                {detail.completedOrders.length > 0 && (
                  <div>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                      Órdenes completadas
                    </p>
                    <div className="space-y-2">
                      {detail.completedOrders.map((order: any) => (
                        <div
                          key={order.id}
                          className="flex items-center justify-between p-2.5 bg-secondary/30 rounded-lg border border-border"
                        >
                          <div>
                            <p className="text-xs font-medium text-foreground">
                              Orden #{order.order_number}
                              {order.customer && (
                                <span className="text-muted-foreground font-normal">
                                  {' '}· {order.customer.full_name}
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {format(parseISO(order.created_at), 'HH:mm')} ·{' '}
                              {(order.items ?? []).length} items
                            </p>
                          </div>
                          <p className="text-sm font-semibold text-primary">
                            {fmt(order.total)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Notas de cierre */}
                {selectedSession.closing_notes && (
                  <div>
                    <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
                      Notas de cierre
                    </p>
                    <p className="text-sm text-foreground bg-secondary/40 rounded-md px-3 py-2 border border-border">
                      {selectedSession.closing_notes}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}