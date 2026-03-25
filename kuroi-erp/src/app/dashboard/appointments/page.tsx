// src/app/dashboard/appointments/page.tsx
import { getAppointmentsByDate } from '@/lib/actions/appointments'
import { getEmployees } from '@/lib/actions/employees'
import { getCustomers } from '@/lib/actions/customers'
import { getServices } from '@/lib/actions/catalog'
import { AppointmentsClient } from './appointments-client'
import { format } from 'date-fns'

export default async function AppointmentsPage() {
  const today = format(new Date(), 'yyyy-MM-dd')

  const [appointments, employees, customers, services] = await Promise.all([
    getAppointmentsByDate(today),
    getEmployees(),
    getCustomers(),
    getServices(),
  ])

  return (
    <AppointmentsClient
      initialAppointments={appointments}
      employees={employees}
      customers={customers}
      services={services}
      initialDate={today}
    />
  )
}