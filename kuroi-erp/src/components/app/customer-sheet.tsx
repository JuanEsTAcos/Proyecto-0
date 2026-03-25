// src/components/app/customer-sheet.tsx
'use client'

import { useEffect, useState } from 'react'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { getCustomerProfile } from '@/lib/actions/customers'
import { getRFMBadge } from '@/lib/rfm'
import { Phone, Mail, Calendar, Star, AlertTriangle, Sparkles, Clock } from 'lucide-react'
import type { Customer, Appointment } from '@/lib/types'

type Props = {
  customer: Customer
  open: boolean
  onClose: () => void
}

const STATUS_MAP: Record<string, { label: string; color: string }> = {
  scheduled:   { label: 'Programada',  color: 'text-blue-400' },
  confirmed:   { label: 'Confirmada',  color: 'text-blue-400' },
  in_progress: { label: 'En curso',    color: 'text-amber-400' },
  completed:   { label: 'Completada',  color: 'text-emerald-400' },
  cancelled:   { label: 'Cancelada',   color: 'text-muted-foreground' },
  no_show:     { label: 'No asistió',  color: 'text-destructive' },
}

export function CustomerSheet({ customer, open, onClose }: Props) {
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(true)

  const badge = getRFMBadge(customer)

  const initials = customer.full_name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const totalSpend = appointments
    .filter((a) => a.status === 'completed')
    .reduce((sum, a) => sum + (a.total ?? 0), 0)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    getCustomerProfile(customer.id)
      .then(({ appointments }) => setAppointments(appointments as Appointment[]))
      .finally(() => setLoading(false))
  }, [open, customer.id])

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-lg bg-card border-border overflow-y-auto p-6"
        style={{ backgroundColor: 'hsl(0,0%,9%)' }}
      >
        <SheetHeader className="pb-4 border-b border-border">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-primary/20 border-2 border-primary/30 flex items-center justify-center shrink-0">
              <span className="text-lg font-semibold text-primary">{initials}</span>
            </div>
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-lg font-semibold text-foreground">
                {customer.full_name}
              </SheetTitle>
              {badge && (
                <span className={`inline-flex items-center gap-1 text-xs font-medium mt-0.5 ${badge.color}`}>
                  {badge.label === 'VIP' && <Star size={10} />}
                  {badge.label === 'En riesgo' && <AlertTriangle size={10} />}
                  {badge.label === 'Nuevo' && <Sparkles size={10} />}
                  {badge.label}
                </span>
              )}
            </div>
          </div>
        </SheetHeader>

        <div className="space-y-6 pt-5">
          {/* Contacto */}
          <div className="space-y-2">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Contacto</p>
            <div className="space-y-1.5">
              {customer.phone && (
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <Phone size={13} className="text-muted-foreground" />
                  {customer.phone}
                </div>
              )}
              {customer.email && (
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <Mail size={13} className="text-muted-foreground" />
                  {customer.email}
                </div>
              )}
              {customer.birthdate && (
                <div className="flex items-center gap-2 text-sm text-foreground">
                  <Calendar size={13} className="text-muted-foreground" />
                  {new Date(customer.birthdate).toLocaleDateString('es-CO', {
                    day: 'numeric', month: 'long', year: 'numeric'
                  })}
                </div>
              )}
              {!customer.phone && !customer.email && !customer.birthdate && (
                <p className="text-sm text-muted-foreground">Sin datos de contacto</p>
              )}
            </div>
          </div>

          {/* Notas */}
          {customer.notes && (
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Notas</p>
              <p className="text-sm text-foreground bg-secondary/50 rounded-md px-3 py-2 border border-border">
                {customer.notes}
              </p>
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Visitas', value: customer.visit_count },
              {
  label: 'Última visita',
  value: customer.last_visit_at
    ? (() => {
        const nowCO = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Bogota' }))
        const dateCO = new Date(new Date(customer.last_visit_at).toLocaleString('en-US', { timeZone: 'America/Bogota' }))
        const days = Math.floor((nowCO.getTime() - dateCO.getTime()) / (1000 * 60 * 60 * 24))
        return days === 0 ? 'Hoy' : days === 1 ? 'Ayer' : `Hace ${days}d`
      })()
    : '—'
},
              {
                label: 'Gasto total',
                value: `$${totalSpend.toLocaleString('es-CO')}`
              },
            ].map((s) => (
              <div key={s.label} className="bg-secondary/40 rounded-lg p-3 border border-border text-center">
                <p className="text-xs text-muted-foreground mb-1">{s.label}</p>
                <p className="text-sm font-semibold text-foreground">{s.value}</p>
              </div>
            ))}
          </div>

          {/* Historial */}
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              Historial de citas
            </p>

            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 rounded-lg bg-secondary/40 animate-pulse" />
                ))}
              </div>
            ) : appointments.length === 0 ? (
              <div className="flex flex-col items-center py-8 text-center">
                <Clock size={28} className="text-muted-foreground/30 mb-2" />
                <p className="text-sm text-muted-foreground">Sin citas registradas</p>
              </div>
            ) : (
              <div className="space-y-2">
                {appointments.map((apt) => {
                  const status = STATUS_MAP[apt.status] ?? { label: apt.status, color: 'text-muted-foreground' }
                  const date = new Date(apt.starts_at)
                  return (
                    <div
                      key={apt.id}
                      className="flex items-center justify-between p-3 rounded-lg bg-secondary/30 border border-border"
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium text-foreground">
                          {apt.services?.name ?? 'Servicio'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {date.toLocaleDateString('es-CO', {
                            day: 'numeric', month: 'short', year: 'numeric'
                          })} · {apt.employees?.full_name ?? '—'}
                        </p>
                      </div>
                      <div className="text-right space-y-0.5">
                        <p className="text-sm font-medium text-primary">
                          ${(apt.total ?? 0).toLocaleString('es-CO')}
                        </p>
                        <p className={`text-xs ${status.color}`}>{status.label}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}