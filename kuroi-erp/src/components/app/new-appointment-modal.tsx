// src/components/app/new-appointment-modal.tsx
'use client'

import { useState, useEffect } from 'react'
import { format, parseISO, addMinutes } from 'date-fns'
import { es } from 'date-fns/locale'
import { CalendarDays, Clock, RefreshCw } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import {
  createAppointment,
  getAvailableSlots,
  deleteAppointment,
} from '@/lib/actions/appointments'
import type { Employee, Customer, Service, AppointmentFull } from '@/lib/types'

type Props = {
  open: boolean
  onClose: () => void
  employees: Employee[]
  customers: Customer[]
  services: Service[]
  prefillEmployeeId?: string
  prefillTime?: string
  currentDate: string
  onCreated: (apt: AppointmentFull) => void
  onDeleted?: (id: string) => void
  rescheduleFrom?: AppointmentFull | null
}

export function NewAppointmentModal({
  open,
  onClose,
  employees,
  customers,
  services,
  prefillEmployeeId = '',
  prefillTime = '',
  currentDate,
  onCreated,
  onDeleted,
  rescheduleFrom,
}: Props) {
  const isRescheduling = !!rescheduleFrom

  const [loading, setLoading] = useState(false)
  const [slots, setSlots] = useState<string[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)

  const [customerId, setCustomerId] = useState('')
  const [employeeId, setEmployeeId] = useState(prefillEmployeeId)
  const [serviceId, setServiceId] = useState('')
  const [selectedSlot, setSelectedSlot] = useState(prefillTime)
  const [notes, setNotes] = useState('')
  const [date, setDate] = useState(currentDate)
  const [customerSearch, setCustomerSearch] = useState('')
  const [serviceSearch, setServiceSearch] = useState('')

  const selectedService = services.find((s) => s.id === serviceId)
  const selectedCustomer = customers.find((c) => c.id === customerId)

  const filteredCustomers = customers.filter((c) =>
    c.full_name.toLowerCase().includes(customerSearch.toLowerCase()) ||
    (c.phone ?? '').includes(customerSearch)
  )
  const filteredServices = services.filter((s) =>
    s.name.toLowerCase().includes(serviceSearch.toLowerCase())
  )
  

  // Cargar slots disponibles
  useEffect(() => {
    if (!employeeId || !serviceId || !date) {
      setSlots([])
      return
    }
    setLoadingSlots(true)
    getAvailableSlots(employeeId, serviceId, date)
      .then(setSlots)
      .finally(() => setLoadingSlots(false))
  }, [employeeId, serviceId, date])

  // Prellenar cuando se abre el modal
  useEffect(() => {
    if (!open) return

    if (rescheduleFrom) {
      // Modo re-agendar — prellenar con datos de la cita existente
      setCustomerId(rescheduleFrom.customer_id)
      setCustomerSearch(rescheduleFrom.customers?.full_name ?? '')
      setEmployeeId(rescheduleFrom.employee_id)
      setServiceId(rescheduleFrom.service_id)
      setServiceSearch(rescheduleFrom.services?.name ?? '')
      setNotes(rescheduleFrom.notes ?? '')
      setDate(currentDate)
      setSelectedSlot('')
    } else {
      // Modo crear nuevo
      setCustomerId('')
      setCustomerSearch('')
      setEmployeeId(prefillEmployeeId)
      setServiceId('')
      setServiceSearch('')
      setNotes('')
      setDate(currentDate)
      setSelectedSlot(prefillTime)
    }
  }, [open, rescheduleFrom, prefillEmployeeId, prefillTime, currentDate])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!customerId || !employeeId || !serviceId || !selectedSlot) return
    if (!selectedService) return
    setLoading(true)

    const startsAt = selectedSlot
    const endsAt = addMinutes(
      parseISO(selectedSlot),
      selectedService.duration_min
    ).toISOString()

    try {
      // Si es re-agendamiento, elimina la cita anterior primero
      if (rescheduleFrom) {
        await deleteAppointment(rescheduleFrom.id)
        onDeleted?.(rescheduleFrom.id)
      }

      const created = await createAppointment({
        customer_id: customerId,
        employee_id: employeeId,
        service_id: serviceId,
        starts_at: startsAt,
        ends_at: endsAt,
        price: selectedService.price,
        notes: notes || undefined,
      })

      onCreated(created as AppointmentFull)
      onClose()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            {isRescheduling ? (
              <>
                <RefreshCw size={16} className="text-primary" />
                Re-agendar cita
              </>
            ) : (
              <>
                <CalendarDays size={16} className="text-primary" />
                Nueva cita
              </>
            )}
          </DialogTitle>
        </DialogHeader>

        {/* Banner de re-agendamiento */}
        {isRescheduling && rescheduleFrom && (
          <div className="bg-amber-400/10 border border-amber-400/30 rounded-md px-3 py-2">
            <p className="text-xs text-amber-400 font-medium">Reagendando cita</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Cita original:{' '}
              {format(parseISO(rescheduleFrom.starts_at), "d 'de' MMMM HH:mm", { locale: es })}
              {' '}· La cita anterior será eliminada automáticamente
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 mt-1">
          {/* Fecha */}
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-widest text-muted-foreground">
              Nueva fecha *
            </Label>
            <Input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value)
                setSelectedSlot('')
              }}
              className="bg-background border-border [color-scheme:dark]"
              required
            />
          </div>

          {/* Cliente — solo lectura en modo re-agendar */}
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-widest text-muted-foreground">
              Cliente *
            </Label>
            {isRescheduling ? (
              <div className="flex items-center gap-2 px-3 py-2 rounded-md border border-border bg-secondary/40 text-sm text-foreground">
                <span className="w-6 h-6 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center text-[10px] font-semibold text-primary shrink-0">
                  {rescheduleFrom?.customers?.full_name?.[0] ?? 'C'}
                </span>
                {rescheduleFrom?.customers?.full_name ?? '—'}
                <span className="ml-auto text-xs text-muted-foreground">Sin cambios</span>
              </div>
            ) : (
              <div className="space-y-2">
                <Input
                  placeholder="Buscar cliente por nombre o teléfono..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="bg-background border-border text-sm h-9"
                />
                {customerSearch && !customerId && (
                  <div
                    className="rounded-md border border-border overflow-hidden"
                    style={{ backgroundColor: 'hsl(0,0%,9%)' }}
                  >
                    <div className="overflow-y-auto" style={{ maxHeight: '160px' }}>
                      {filteredCustomers.length === 0 ? (
                        <p className="px-3 py-3 text-xs text-muted-foreground text-center">
                          Sin resultados
                        </p>
                      ) : (
                        filteredCustomers.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setCustomerId(c.id)
                              setCustomerSearch(c.full_name)
                            }}
                            className="w-full text-left px-3 py-2 text-sm hover:bg-white/5 transition-colors text-foreground"
                          >
                            <p>{c.full_name}</p>
                            {c.phone && (
                              <p className="text-xs text-muted-foreground">{c.phone}</p>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
                {customerId && (
                  <p className="text-xs text-emerald-400">
                    ✓ {selectedCustomer?.full_name}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Empleado */}
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-widest text-muted-foreground">
              Empleado *
            </Label>
            <div className="grid grid-cols-2 gap-2">
              {employees.map((emp) => (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => {
                    setEmployeeId(emp.id)
                    setSelectedSlot('')
                  }}
                  style={employeeId === emp.id ? {
                    borderColor: emp.color,
                    backgroundColor: emp.color + '20',
                    color: emp.color,
                  } : {}}
                  className={`flex items-center gap-2 px-3 py-2 rounded-md text-xs border transition-colors ${
                    employeeId === emp.id
                      ? 'font-medium'
                      : 'border-border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center text-white text-[9px] font-bold shrink-0"
                    style={{ backgroundColor: emp.color ?? '#6366f1' }}
                  >
                    {emp.full_name[0]}
                  </div>
                  <span className="truncate">{emp.full_name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Servicio — solo lectura en modo re-agendar */}
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-widest text-muted-foreground">
              Servicio *
            </Label>
            {isRescheduling ? (
              <div className="flex items-center justify-between px-3 py-2 rounded-md border border-border bg-secondary/40 text-sm text-foreground">
                <span>{rescheduleFrom?.services?.name ?? '—'}</span>
                <span className="text-xs text-muted-foreground">
                  {rescheduleFrom?.services?.duration_min ?? 0} min ·{' '}
                  ${(rescheduleFrom?.price ?? 0).toLocaleString('es-CO')}
                </span>
              </div>
            ) : (
              <div className="space-y-2">
                <Input
                  placeholder="Buscar servicio..."
                  value={serviceSearch}
                  onChange={(e) => {
                    setServiceSearch(e.target.value)
                    setServiceId('')
                    setSelectedSlot('')
                  }}
                  className="bg-background border-border text-sm h-9"
                />
                <div
                  className="rounded-md border border-border overflow-hidden"
                  style={{ backgroundColor: 'hsl(0,0%,9%)' }}
                >
                  <div className="overflow-y-auto" style={{ maxHeight: '160px' }}>
                    {filteredServices.length === 0 ? (
                      <p className="px-3 py-3 text-xs text-muted-foreground text-center">
                        Sin servicios
                      </p>
                    ) : (
                      filteredServices.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => {
                            setServiceId(s.id)
                            setServiceSearch(s.name)
                            setSelectedSlot('')
                          }}
                          className={`w-full text-left px-3 py-2 text-sm hover:bg-white/5 transition-colors flex items-center justify-between ${
                            serviceId === s.id ? 'text-primary font-medium' : 'text-foreground'
                          }`}
                        >
                          <span>{s.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {s.duration_min}min · ${s.price.toLocaleString('es-CO')}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Slots disponibles */}
          {employeeId && serviceId && (
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-2">
                <Clock size={11} />
                Horario disponible *
              </Label>
              {loadingSlots ? (
                <p className="text-xs text-muted-foreground animate-pulse">
                  Calculando disponibilidad...
                </p>
              ) : slots.length === 0 ? (
                <p className="text-xs text-destructive">
                  Sin horarios disponibles para este día
                </p>
              ) : (
                <div className="grid grid-cols-4 gap-1.5 max-h-36 overflow-y-auto">
                  {slots.map((slot) => {
                    const time = format(parseISO(slot), 'HH:mm')
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setSelectedSlot(slot)}
                        style={selectedSlot === slot ? {
                          backgroundColor: '#4ade80',
                          borderColor: '#4ade80',
                          color: '#052e16',
                        } : {}}
                        className={`py-1.5 rounded-md text-xs border transition-colors font-medium ${
                          selectedSlot === slot
                            ? ''
                            : 'border-border text-muted-foreground hover:text-foreground hover:border-primary/40'
                        }`}
                      >
                        {time}
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {/* Notas */}
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-widest text-muted-foreground">
              Notas
            </Label>
            <Input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Instrucciones especiales..."
              className="bg-background border-border"
            />
          </div>

          {/* Resumen */}
          {customerId && serviceId && selectedSlot && (
            <div className="bg-primary/5 border border-primary/20 rounded-md p-3 space-y-1">
              <p className="text-xs font-medium text-primary">
                {isRescheduling ? 'Nueva fecha de la cita' : 'Resumen de la cita'}
              </p>
              <p className="text-xs text-muted-foreground">
                {selectedCustomer?.full_name ?? rescheduleFrom?.customers?.full_name} ·{' '}
                {selectedService?.name} ·{' '}
                {format(parseISO(selectedSlot), "HH:mm 'del' d 'de' MMMM", { locale: es })}
              </p>
              <p className="text-xs font-medium text-primary">
                ${selectedService?.price.toLocaleString('es-CO')}
              </p>
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1 border-border"
              onClick={onClose}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={loading || !customerId || !employeeId || !serviceId || !selectedSlot}
              className="flex-1 bg-primary hover:bg-primary/90"
            >
              {loading
                ? isRescheduling ? 'Reagendando...' : 'Agendando...'
                : isRescheduling ? 'Confirmar re-agenda' : 'Confirmar cita'
              }
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}