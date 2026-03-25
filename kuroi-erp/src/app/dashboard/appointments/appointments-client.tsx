// src/app/dashboard/appointments/appointments-client.tsx
'use client'

import { useState } from 'react'
import { format, addDays, subDays, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'
import { ChevronLeft, ChevronRight, Plus, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AppointmentCard } from '@/components/app/appointment-card'
import { NewAppointmentModal } from '@/components/app/new-appointment-modal'
import { getAppointmentsByDate } from '@/lib/actions/appointments'
import type { AppointmentFull, Employee, Customer, Service } from '@/lib/types'

type Props = {
  initialAppointments: AppointmentFull[]
  employees: Employee[]
  customers: Customer[]
  services: Service[]
  initialDate: string
}

// Horas de la agenda: 8:00 a 20:00
const HOURS = Array.from({ length: 13 }, (_, i) => i + 8)

export function AppointmentsClient({
  initialAppointments,
  employees,
  customers,
  services,
  initialDate,
}: Props) {
  const [appointments, setAppointments] = useState<AppointmentFull[]>(initialAppointments)
  const [currentDate, setCurrentDate] = useState(initialDate)
  const [loadingDate, setLoadingDate] = useState(false)
  const [openModal, setOpenModal] = useState(false)
  const [prefillEmployee, setPrefillEmployee] = useState<string>('')
  const [prefillTime, setPrefillTime] = useState<string>('')
  const [rescheduling, setRescheduling] = useState<AppointmentFull | null>(null)

  const activeEmployees = employees.filter((e) => 
  e.is_active && ['barber', 'manicurist'].includes(e.role)
)

  async function changeDate(newDate: string) {
    setLoadingDate(true)
    setCurrentDate(newDate)
    const data = await getAppointmentsByDate(newDate)
    setAppointments(data as AppointmentFull[])
    setLoadingDate(false)
  }
function handleReschedule(apt: AppointmentFull) {
  setPrefillEmployee(apt.employee_id)
  setPrefillTime('')
  setRescheduling(apt)
  setOpenModal(true)
}
  function handlePrevDay() {
    const prev = format(subDays(parseISO(currentDate), 1), 'yyyy-MM-dd')
    changeDate(prev)
  }

  function handleNextDay() {
    const next = format(addDays(parseISO(currentDate), 1), 'yyyy-MM-dd')
    changeDate(next)
  }

  function handleToday() {
    changeDate(format(new Date(), 'yyyy-MM-dd'))
  }

  function handleCellClick(employeeId: string, hour: number) {
    const time = `${currentDate}T${String(hour).padStart(2, '0')}:00:00`
    setPrefillEmployee(employeeId)
    setPrefillTime(time)
    setOpenModal(true)
  }

  function handleAppointmentCreated(apt: AppointmentFull) {
    setAppointments((prev) => [...prev, apt])
  }

  function handleAppointmentUpdated(apt: AppointmentFull) {
    setAppointments((prev) =>
      prev.map((a) => (a.id === apt.id ? apt : a))
    )
  }

  function handleAppointmentDeleted(id: string) {
    setAppointments((prev) => prev.filter((a) => a.id !== id))
  }

  // Calcular posición y altura de una cita en la grilla
  function getAppointmentStyle(apt: AppointmentFull) {
    const start = parseISO(apt.starts_at)
    const end = parseISO(apt.ends_at)
    const startMinutes = start.getHours() * 60 + start.getMinutes()
    const endMinutes = end.getHours() * 60 + end.getMinutes()
    const gridStart = 8 * 60 // 8:00

    const top = ((startMinutes - gridStart) / 60) * 64
    const height = Math.max(((endMinutes - startMinutes) / 60) * 64, 40)

    return { top, height }
  }

  const dateLabel = format(parseISO(currentDate), "EEEE d 'de' MMMM", { locale: es })
  const isToday = currentDate === format(new Date(), 'yyyy-MM-dd')

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight capitalize">
            {dateLabel}
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {appointments.length} citas programadas
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleToday}
            className="border-border text-muted-foreground hover:text-foreground h-9 text-xs"
          >
            Hoy
          </Button>
          <div className="flex items-center border border-border rounded-md">
            <Button
              variant="ghost"
              size="icon"
              onClick={handlePrevDay}
              className="h-9 w-9 rounded-r-none border-r border-border"
            >
              <ChevronLeft size={15} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNextDay}
              className="h-9 w-9 rounded-l-none"
            >
              <ChevronRight size={15} />
            </Button>
          </div>
          <Button
            className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2 h-9"
            onClick={() => {
              setPrefillEmployee('')
              setPrefillTime('')
              setOpenModal(true)
            }}
          >
            <Plus size={15} />
            Nueva cita
          </Button>
        </div>
      </div>

      {/* Agenda grid */}
      <div className="bg-card border border-border rounded-lg overflow-hidden">
        {/* Header empleados */}
        <div
          className="grid border-b border-border"
          style={{ gridTemplateColumns: `64px repeat(${activeEmployees.length}, 1fr)` }}
        >
          <div className="p-3 border-r border-border" />
          {activeEmployees.map((emp) => (
            <div
              key={emp.id}
              className="p-3 border-r border-border last:border-r-0 flex items-center gap-2"
            >
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-semibold shrink-0"
                style={{ backgroundColor: emp.color ?? '#6366f1' }}
              >
                {emp.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
              </div>
              <span className="text-xs font-medium text-foreground truncate">
                {emp.full_name.split(' ')[0]}
              </span>
            </div>
          ))}
        </div>

        {/* Grid de horas */}
        <div className="overflow-y-auto" style={{ maxHeight: '600px' }}>
          {loadingDate ? (
            <div className="flex items-center justify-center py-20">
              <div className="text-sm text-muted-foreground animate-pulse">
                Cargando agenda...
              </div>
            </div>
          ) : activeEmployees.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3">
              <Calendar size={32} className="text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">
                No hay empleados activos
              </p>
            </div>
          ) : (
            <div
              className="grid"
              style={{ gridTemplateColumns: `64px repeat(${activeEmployees.length}, 1fr)` }}
            >
              {/* Columna de horas */}
              <div>
                {HOURS.map((hour) => (
                  <div
                    key={hour}
                    className="h-16 border-b border-border border-r flex items-start pt-1 px-2"
                  >
                    <span className="text-[10px] text-muted-foreground">
                      {String(hour).padStart(2, '0')}:00
                    </span>
                  </div>
                ))}
              </div>

              {/* Columnas por empleado */}
              {activeEmployees.map((emp) => {
                const empApts = appointments.filter(
                  (a) => a.employee_id === emp.id
                )
                return (
                  <div key={emp.id} className="relative border-r border-border last:border-r-0">
                    {/* Celdas de hora clickeables */}
                    {HOURS.map((hour) => (
                      <div
                        key={hour}
                        className="h-16 border-b border-border hover:bg-primary/5 cursor-pointer transition-colors group"
                        onClick={() => handleCellClick(emp.id, hour)}
                      >
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center h-full">
                          <Plus size={14} className="text-primary/50" />
                        </div>
                      </div>
                    ))}

                    {/* Citas posicionadas absolutamente */}
                    {empApts.map((apt) => {
                      const { top, height } = getAppointmentStyle(apt)
                      return (
                        <div
                          key={apt.id}
                          className="absolute left-1 right-1 z-20"
                          style={{ top: `${top}px`, height: `${height}px` }}
                        >
                          <AppointmentCard
                            appointment={apt}
                            onUpdated={handleAppointmentUpdated}
                            onDeleted={handleAppointmentDeleted}
                            onReschedule={handleReschedule}
                          />
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* Modal nueva cita */}
      <NewAppointmentModal
        open={openModal}
        onClose={() => {
          setOpenModal(false)
          setRescheduling(null)
        }}
        employees={activeEmployees}
        customers={customers}
        services={services}
        prefillEmployeeId={prefillEmployee}
        prefillTime={prefillTime}
        currentDate={currentDate}
        onCreated={handleAppointmentCreated}
        onDeleted={handleAppointmentDeleted}
        rescheduleFrom={rescheduling}
    />
    </div>
  )
}