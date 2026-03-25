// src/lib/actions/payroll.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import {
  startOfDay, endOfDay,
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  format,
} from 'date-fns'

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
    .from('businesses').select('id').limit(1).single()

  if (!business) throw new Error('No se encontró negocio')
  return business.id
}

export type PayrollPeriod = 'daily' | 'weekly' | 'biweekly' | 'monthly'

function getPeriodRange(period: PayrollPeriod, referenceDate = new Date()) {
  switch (period) {
    case 'daily':
      return { start: startOfDay(referenceDate), end: endOfDay(referenceDate) }
    case 'weekly':
      return {
        start: startOfWeek(referenceDate, { weekStartsOn: 1 }),
        end: endOfWeek(referenceDate, { weekStartsOn: 1 }),
      }
    case 'biweekly': {
      const day = referenceDate.getDate()
      const month = referenceDate.getMonth()
      const year = referenceDate.getFullYear()
      if (day <= 15) {
        return {
          start: new Date(year, month, 1),
          end: new Date(year, month, 15, 23, 59, 59),
        }
      } else {
        return {
          start: new Date(year, month, 16),
          end: endOfMonth(referenceDate),
        }
      }
    }
    case 'monthly':
      return { start: startOfMonth(referenceDate), end: endOfMonth(referenceDate) }
  }
}

export async function getPayrollData(period: PayrollPeriod) {
  const supabase = await createClient()
  const businessId = await getBusinessId()
  const { start, end } = getPeriodRange(period)

  // Empleados activos
  const { data: employees } = await supabase
    .from('employees')
    .select('*')
    .eq('business_id', businessId)
    .eq('is_active', true)
    .order('full_name')

  if (!employees) return []

  // Citas completadas del período (agenda normal + walk-in)
  const { data: appointments } = await supabase
    .from('appointments')
    .select('employee_id, total, price, tip, service_id, source, services(name)')
    .eq('business_id', businessId)
    .eq('status', 'completed')
    .gte('starts_at', start.toISOString())
    .lte('starts_at', end.toISOString())

  const apts = appointments ?? []

  // Servicios vendidos por POS que NO tienen appointment walk-in
  // (órdenes anteriores al fix o sin cliente asignado)
  const { data: posServices } = await supabase
    .from('pos_order_items')
    .select('employee_id, subtotal, name, service_id, order:pos_orders!inner(business_id, status, completed_at)')
    .eq('order.business_id', businessId)
    .eq('order.status', 'completed')
    .eq('item_type', 'service')
    .not('employee_id', 'is', null)
    .gte('order.completed_at', start.toISOString())
    .lte('order.completed_at', end.toISOString())

  const posServiceItems = posServices ?? []

  // Set de combinaciones employee+service que ya están en appointments walk-in
  // para evitar doble conteo
  const walkInSet = new Set(
    apts
      .filter((a) => a.source === 'walk_in')
      .map((a) => `${a.employee_id}-${a.service_id}`)
  )

  // Calcular nómina por empleado
  const payrollData = employees.map((emp) => {
    // Citas del empleado (agenda + walk-in)
    const empApts = apts.filter((a) => a.employee_id === emp.id)

    // Servicios POS sin cita duplicada
    const empPosServices = posServiceItems.filter(
      (i) =>
        i.employee_id === emp.id &&
        !walkInSet.has(`${i.employee_id}-${i.service_id}`)
    )

    // Totales combinados
    const aptRevenue = empApts.reduce((sum, a) => sum + (a.total ?? 0), 0)
    const posRevenue = empPosServices.reduce((sum, i) => sum + (i.subtotal ?? 0), 0)
    const servicesRevenue = aptRevenue + posRevenue
    const servicesCount = empApts.length + empPosServices.length
    const tipsTotal = empApts.reduce((sum, a) => sum + (a.tip ?? 0), 0)

    // Detalle de servicios para mostrar
    const allServices = [
      ...empApts.map((a) => ({
        name: (a.services as any)?.name ?? 'Servicio',
        total: a.total ?? 0,
        source: a.source ?? 'scheduled',
      })),
      ...empPosServices.map((i) => ({
        name: i.name,
        total: i.subtotal ?? 0,
        source: 'pos_direct',
      })),
    ]

    let amountToPay = 0
    let breakdown = ''

    switch (emp.compensation_type) {
      case 'commission':
        amountToPay = (servicesRevenue * emp.commission_pct) / 100
        breakdown = `${emp.commission_pct}% de $${servicesRevenue.toLocaleString('es-CO')}`
        break

      case 'salary': {
        const periodDays =
          period === 'daily' ? 1
          : period === 'weekly' ? 7
          : period === 'biweekly' ? 15
          : 30
        amountToPay = (emp.salary_amount * periodDays) / 30
        breakdown = `Salario proporcional (${periodDays} días)`
        break
      }

      case 'rent': {
        const rentByPeriod: Record<string, number> = {
          daily:
            emp.rent_frequency === 'daily' ? emp.rent_amount
            : emp.rent_frequency === 'weekly' ? emp.rent_amount / 7
            : emp.rent_amount / 30,
          weekly:
            emp.rent_frequency === 'weekly' ? emp.rent_amount
            : emp.rent_frequency === 'monthly' ? emp.rent_amount / 4
            : emp.rent_amount * 7,
          biweekly:
            emp.rent_frequency === 'monthly' ? emp.rent_amount / 2
            : emp.rent_amount,
          monthly:
            emp.rent_frequency === 'monthly' ? emp.rent_amount
            : emp.rent_frequency === 'weekly' ? emp.rent_amount * 4
            : emp.rent_amount * 30,
        }
        amountToPay = rentByPeriod[period] ?? emp.rent_amount
        breakdown = `Renta ${
          emp.rent_frequency === 'daily' ? 'diaria'
          : emp.rent_frequency === 'weekly' ? 'semanal'
          : 'mensual'
        }`
        break
      }

      case 'mixed': {
        const commissionPart = (servicesRevenue * emp.commission_pct) / 100
        const periodDays =
          period === 'daily' ? 1
          : period === 'weekly' ? 7
          : period === 'biweekly' ? 15
          : 30
        const salaryPart = (emp.salary_amount * periodDays) / 30
        amountToPay = salaryPart + commissionPart
        breakdown = `Salario $${salaryPart.toLocaleString('es-CO')} + comisión $${commissionPart.toLocaleString('es-CO')}`
        break
      }
    }

    return {
      employee: emp,
      servicesCount,
      servicesRevenue,
      tipsTotal,
      amountToPay: Math.round(amountToPay),
      breakdown,
      periodStart: format(start, 'yyyy-MM-dd'),
      periodEnd: format(end, 'yyyy-MM-dd'),
      services: allServices,
    }
  })

  return payrollData
}

export async function markAsPaid(input: {
  employeeId: string
  periodType: PayrollPeriod
  periodStart: string
  periodEnd: string
  servicesCount: number
  servicesRevenue: number
  commissionAmount: number
  salaryAmount: number
  rentAmount: number
  totalToPay: number
  notes?: string
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { error } = await supabase
    .from('payroll_records')
    .insert({
      business_id: businessId,
      employee_id: input.employeeId,
      period_type: input.periodType,
      period_start: input.periodStart,
      period_end: input.periodEnd,
      services_count: input.servicesCount,
      services_revenue: input.servicesRevenue,
      commission_amount: input.commissionAmount,
      salary_amount: input.salaryAmount,
      rent_amount: input.rentAmount,
      total_to_pay: input.totalToPay,
      status: 'paid',
      paid_at: new Date().toISOString(),
      notes: input.notes,
    })

  if (error) throw error
  revalidatePath('/dashboard/payroll')
}

export async function getPayrollHistory(employeeId?: string) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  let query = supabase
    .from('payroll_records')
    .select('*, employee:employees(id, full_name, color, role)')
    .eq('business_id', businessId)
    .order('period_start', { ascending: false })
    .limit(50)

  if (employeeId) query = query.eq('employee_id', employeeId)

  const { data, error } = await query
  if (error) throw error
  return data
}