// src/lib/actions/appointments.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

async function getBusinessId() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  const { data: employee } = await supabase
    .from('employees')
    .select('business_id')
    .eq('auth_user_id', user.id)
    .single()

  if (employee) return employee.business_id

  const { data: business } = await supabase
    .from('businesses')
    .select('id')
    .limit(1)
    .single()

  if (!business) throw new Error('No se encontró negocio')
  return business.id
}

export async function getAppointmentsByDate(date: string) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const startOfDay = `${date}T00:00:00`
  const endOfDay = `${date}T23:59:59`

  const { data, error } = await supabase
    .from('appointments')
    .select(`
      *,
      customers(id, full_name, phone),
      employees(id, full_name, color),
      services(id, name, duration_min)
    `)
    .eq('business_id', businessId)
    .gte('starts_at', startOfDay)
    .lte('starts_at', endOfDay)
    .order('starts_at')

  if (error) throw error
  return data
}

export async function getAvailableSlots(
  employeeId: string,
  serviceId: string,
  date: string
) {
  const supabase = await createClient()

  const { data: service } = await supabase
    .from('services')
    .select('duration_min')
    .eq('id', serviceId)
    .single()

  if (!service) return []

  const duration = service.duration_min

  const startOfDay = `${date}T00:00:00`
  const endOfDay = `${date}T23:59:59`

  const { data: existingApts } = await supabase
    .from('appointments')
    .select('starts_at, ends_at')
    .eq('employee_id', employeeId)
    .gte('starts_at', startOfDay)
    .lte('starts_at', endOfDay)
    .not('status', 'in', '("cancelled","no_show")')

  // Hora actual en Colombia (UTC-5)
  const nowColombia = new Date(
    new Date().toLocaleString('en-US', { timeZone: 'America/Bogota' })
  )

  const slots: string[] = []
  const start = 8 * 60
  const end = 20 * 60

  for (let time = start; time + duration <= end; time += 30) {
    const hours = Math.floor(time / 60)
    const minutes = time % 60
    const slotStart = new Date(
      `${date}T${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`
    )
    const slotEnd = new Date(slotStart.getTime() + duration * 60000)

    // ── Validación 1: no mostrar slots en el pasado ──
    const slotColombia = new Date(
      slotStart.toLocaleString('en-US', { timeZone: 'America/Bogota' })
    )
    if (slotColombia <= nowColombia) continue

    // ── Validación 2: no mostrar slots con conflicto ──
    const hasConflict = (existingApts ?? []).some((apt) => {
      const aptStart = new Date(apt.starts_at)
      const aptEnd = new Date(apt.ends_at)
      return slotStart < aptEnd && slotEnd > aptStart
    })

    if (!hasConflict) {
      slots.push(slotStart.toISOString())
    }
  }

  return slots
}

export async function createAppointment(input: {
  customer_id: string
  employee_id: string
  service_id: string
  starts_at: string
  ends_at: string
  price: number
  notes?: string
  payment_method?: string
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('appointments')
    .insert({
      ...input,
      business_id: businessId,
      status: 'scheduled',
      discount: 0,
      tip: 0,
    })
    .select(`
      *,
      customers(id, full_name, phone),
      employees(id, full_name, color),
      services(id, name, duration_min)
    `)
    .single()

  if (error) throw error
  revalidatePath('/dashboard/appointments')
  return data
}

export async function updateAppointmentStatus(
  id: string,
  status: string
) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('appointments')
    .update({ status })
    .eq('id', id)
    .select(`
      *,
      customers(id, full_name, phone),
      employees(id, full_name, color),
      services(id, name, duration_min)
    `)
    .single()

  if (error) throw error
  revalidatePath('/dashboard/appointments')
  return data
}

export async function deleteAppointment(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('appointments')
    .delete()
    .eq('id', id)

  if (error) throw error
  revalidatePath('/dashboard/appointments')
}