// src/lib/actions/dashboard.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import {
  startOfDay, endOfDay,
  startOfWeek, endOfWeek,
  startOfMonth, endOfMonth,
  startOfYear, endOfYear,
  format, eachDayOfInterval,
  eachMonthOfInterval,
} from 'date-fns'
import { es } from 'date-fns/locale'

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

export type Period = 'day' | 'week' | 'month' | 'year'
export type DataFilter = 'all' | 'services' | 'products'

export type DashboardFilters = {
  period: Period
  dataFilter: DataFilter
  employeeId?: string
  serviceId?: string
  productId?: string
  categoryId?: string
}

function getPeriodRange(period: Period) {
  const now = new Date()
  switch (period) {
    case 'day':   return { start: startOfDay(now),  end: endOfDay(now) }
    case 'week':  return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) }
    case 'month': return { start: startOfMonth(now), end: endOfMonth(now) }
    case 'year':  return { start: startOfYear(now),  end: endOfYear(now) }
  }
}

export async function getDashboardStats(filters: DashboardFilters) {
  const supabase = await createClient()
  const businessId = await getBusinessId()
  const { start, end } = getPeriodRange(filters.period)

  // ── Citas del período ──────────────────────────────────────
  let aptsQuery = supabase
    .from('appointments')
    .select('*, employees(id, full_name, color), services(id, name, category_id), customers(id, full_name)')
    .eq('business_id', businessId)
    .gte('starts_at', start.toISOString())
    .lte('starts_at', end.toISOString())

  if (filters.employeeId) aptsQuery = aptsQuery.eq('employee_id', filters.employeeId)
  if (filters.serviceId) aptsQuery = aptsQuery.eq('service_id', filters.serviceId)

  const { data: allAptsData } = await aptsQuery
  const allApts = allAptsData ?? []
  const completedApts = allApts.filter((a) => a.status === 'completed')

  // ── Ventas de productos POS ────────────────────────────────
  let posProductQuery = supabase
    .from('pos_order_items')
    .select('*, order:pos_orders!inner(business_id, status, completed_at, employee_id, created_at), product:products(id, name, category_id)')
    .eq('order.business_id', businessId)
    .eq('order.status', 'completed')
    .eq('item_type', 'product')
    .gte('order.completed_at', start.toISOString())
    .lte('order.completed_at', end.toISOString())

  if (filters.productId) posProductQuery = posProductQuery.eq('product_id', filters.productId)
  if (filters.categoryId) posProductQuery = posProductQuery.eq('product.category_id', filters.categoryId)

  const { data: posItemsData } = await posProductQuery
  const posItems = posItemsData ?? []

  // ── Servicios vendidos por POS (para empleados con rol de servicio) ──
  let posServiceQuery = supabase
    .from('pos_order_items')
    .select('subtotal, employee_id, service_id, name, order:pos_orders!inner(business_id, status, completed_at)')
    .eq('order.business_id', businessId)
    .eq('order.status', 'completed')
    .eq('item_type', 'service')
    .gte('order.completed_at', start.toISOString())
    .lte('order.completed_at', end.toISOString())

  if (filters.employeeId) posServiceQuery = posServiceQuery.eq('employee_id', filters.employeeId)
  if (filters.serviceId) posServiceQuery = posServiceQuery.eq('service_id', filters.serviceId)

  const { data: posServiceItemsData } = await posServiceQuery
  const posServiceItems = posServiceItemsData ?? []

  // ── Calcular ingresos ──────────────────────────────────────
  let serviceRevenue = 0
  let productRevenue = 0

  if (filters.dataFilter !== 'products') {
    const aptRevenue = completedApts.reduce((sum, a) => sum + (a.total ?? 0), 0)
    const posServiceRevenue = posServiceItems.reduce((sum, i) => sum + (i.subtotal ?? 0), 0)
    // Evitar doble conteo: las citas walk-in ya están en appointments
    // solo sumar pos_service_items cuya cita NO existe en appointments
    const walkInAptEmployeeServices = new Set(
      completedApts
        .filter((a) => a.source === 'walk_in')
        .map((a) => `${a.employee_id}-${a.service_id}`)
    )
    const nonDuplicatePosServiceRevenue = posServiceItems
      .filter((i) => !walkInAptEmployeeServices.has(`${i.employee_id}-${i.service_id}`))
      .reduce((sum, i) => sum + (i.subtotal ?? 0), 0)

    serviceRevenue = aptRevenue + nonDuplicatePosServiceRevenue
  }

  if (filters.dataFilter !== 'services') {
    productRevenue = posItems.reduce((sum, i) => sum + (i.subtotal ?? 0), 0)
  }

  const totalRevenue = serviceRevenue + productRevenue

  // ── Egresos ────────────────────────────────────────────────
  const { data: expensesData } = await supabase
    .from('expenses')
    .select('*')
    .eq('business_id', businessId)
    .gte('date', format(start, 'yyyy-MM-dd'))
    .lte('date', format(end, 'yyyy-MM-dd'))
    .order('date', { ascending: false })

  const expenses = expensesData ?? []
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount ?? 0), 0)

  const expensesByCategory: Record<string, number> = {}
  expenses.forEach((e) => {
    expensesByCategory[e.category] = (expensesByCategory[e.category] ?? 0) + e.amount
  })

  // ── Citas por estado ───────────────────────────────────────
  const byStatus = {
    scheduled:   allApts.filter((a) => a.status === 'scheduled').length,
    confirmed:   allApts.filter((a) => a.status === 'confirmed').length,
    in_progress: allApts.filter((a) => a.status === 'in_progress').length,
    completed:   completedApts.length,
    cancelled:   allApts.filter((a) => a.status === 'cancelled').length,
    no_show:     allApts.filter((a) => a.status === 'no_show').length,
  }

  // ── Top servicios ──────────────────────────────────────────
  const serviceMap: Record<string, { name: string; count: number; revenue: number }> = {}

  if (filters.dataFilter !== 'products') {
    // De citas
    completedApts.forEach((a) => {
      const id = a.service_id
      const name = (a.services as any)?.name ?? 'Servicio'
      if (!serviceMap[id]) serviceMap[id] = { name, count: 0, revenue: 0 }
      serviceMap[id].count++
      serviceMap[id].revenue += a.total ?? 0
    })
    // De POS (sin duplicar walk-in)
    const walkInSet = new Set(
      completedApts
        .filter((a) => a.source === 'walk_in')
        .map((a) => `${a.employee_id}-${a.service_id}`)
    )
    posServiceItems
      .filter((i) => !walkInSet.has(`${i.employee_id}-${i.service_id}`))
      .forEach((i) => {
        const id = i.service_id ?? i.name
        if (!serviceMap[id]) serviceMap[id] = { name: i.name, count: 0, revenue: 0 }
        serviceMap[id].count++
        serviceMap[id].revenue += i.subtotal ?? 0
      })
  }

  const topServices = Object.values(serviceMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)

  // ── Top productos ──────────────────────────────────────────
  const productMap: Record<string, { name: string; count: number; revenue: number }> = {}

  if (filters.dataFilter !== 'services') {
    posItems.forEach((item) => {
      const id = item.product_id ?? item.name
      const name = (item.product as any)?.name ?? item.name
      if (!productMap[id]) productMap[id] = { name, count: 0, revenue: 0 }
      productMap[id].count += item.quantity
      productMap[id].revenue += item.subtotal ?? 0
    })
  }

  const topProducts = Object.values(productMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)

  // ── Top empleados ──────────────────────────────────────────
  const employeeMap: Record<string, { name: string; color: string; count: number; revenue: number }> = {}

  if (filters.dataFilter !== 'products') {
    completedApts.forEach((a) => {
      const id = a.employee_id
      const name = (a.employees as any)?.full_name ?? 'Empleado'
      const color = (a.employees as any)?.color ?? '#6366f1'
      if (!employeeMap[id]) employeeMap[id] = { name, color, count: 0, revenue: 0 }
      employeeMap[id].count++
      employeeMap[id].revenue += a.total ?? 0
    })
  }

  const topEmployees = Object.values(employeeMap)
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5)

  // ── Helpers para gráfica ───────────────────────────────────
  function getServiceRevForDay(dayStr: string) {
    if (filters.dataFilter === 'products') return 0
    return completedApts
      .filter((a) => format(new Date(a.starts_at), 'yyyy-MM-dd') === dayStr)
      .reduce((sum, a) => sum + (a.total ?? 0), 0)
  }

  function getProductRevForDay(dayStr: string) {
    if (filters.dataFilter === 'services') return 0
    return posItems
      .filter((i) => format(new Date((i.order as any).completed_at), 'yyyy-MM-dd') === dayStr)
      .reduce((sum, i) => sum + (i.subtotal ?? 0), 0)
  }

  function getExpensesForDay(dayStr: string) {
    return expenses.filter((e) => e.date === dayStr).reduce((sum, e) => sum + e.amount, 0)
  }

  // ── Gráfica según período ──────────────────────────────────
  let chartData: { label: string; services: number; products: number; expenses: number; total: number }[] = []

  if (filters.period === 'day') {
    chartData = Array.from({ length: 13 }, (_, i) => {
      const hour = i + 8
      const hourApts = completedApts.filter((a) => new Date(a.starts_at).getHours() === hour)
      const hourProducts = posItems.filter((i) => new Date((i.order as any).completed_at).getHours() === hour)
      const sRev = filters.dataFilter !== 'products' ? hourApts.reduce((sum, a) => sum + (a.total ?? 0), 0) : 0
      const pRev = filters.dataFilter !== 'services' ? hourProducts.reduce((sum, i) => sum + (i.subtotal ?? 0), 0) : 0
      return { label: `${String(hour).padStart(2, '0')}:00`, services: sRev, products: pRev, expenses: 0, total: sRev + pRev }
    })
  } else if (filters.period === 'week') {
    const days = eachDayOfInterval({ start, end })
    chartData = days.map((day) => {
      const dayStr = format(day, 'yyyy-MM-dd')
      const sRev = getServiceRevForDay(dayStr)
      const pRev = getProductRevForDay(dayStr)
      return { label: format(day, 'EEE', { locale: es }), services: sRev, products: pRev, expenses: getExpensesForDay(dayStr), total: sRev + pRev }
    })
  } else if (filters.period === 'month') {
    const days = eachDayOfInterval({ start, end })
    chartData = days.map((day) => {
      const dayStr = format(day, 'yyyy-MM-dd')
      const sRev = getServiceRevForDay(dayStr)
      const pRev = getProductRevForDay(dayStr)
      return { label: format(day, 'd'), services: sRev, products: pRev, expenses: getExpensesForDay(dayStr), total: sRev + pRev }
    })
  } else {
    const months = eachMonthOfInterval({ start, end })
    chartData = months.map((month) => {
      const monthStr = format(month, 'yyyy-MM')
      const sRev = filters.dataFilter !== 'products'
        ? completedApts.filter((a) => format(new Date(a.starts_at), 'yyyy-MM') === monthStr).reduce((sum, a) => sum + (a.total ?? 0), 0)
        : 0
      const pRev = filters.dataFilter !== 'services'
        ? posItems.filter((i) => format(new Date((i.order as any).completed_at), 'yyyy-MM') === monthStr).reduce((sum, i) => sum + (i.subtotal ?? 0), 0)
        : 0
      return {
        label: format(month, 'MMM', { locale: es }),
        services: sRev,
        products: pRev,
        expenses: expenses.filter((e) => e.date.startsWith(monthStr)).reduce((sum, e) => sum + e.amount, 0),
        total: sRev + pRev,
      }
    })
  }

  const { count: totalCustomers } = await supabase
    .from('customers')
    .select('*', { count: 'exact', head: true })
    .eq('business_id', businessId)

  return {
    filters,
    serviceRevenue,
    productRevenue,
    totalRevenue,
    totalExpenses,
    profit: totalRevenue - totalExpenses,
    appointments: { total: allApts.length, byStatus },
    topServices,
    topProducts,
    topEmployees,
    chartData,
    expenses,
    expensesByCategory,
    totalCustomers: totalCustomers ?? 0,
  }
}

// ── Egresos ────────────────────────────────────────────────────
export async function createExpense(input: {
  category: string
  description: string
  amount: number
  date: string
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('expenses')
    .insert({ ...input, business_id: businessId })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function deleteExpense(id: string) {
  const supabase = await createClient()
  const { error } = await supabase.from('expenses').delete().eq('id', id)
  if (error) throw error
}

// ── Filtros disponibles ────────────────────────────────────────
export async function getDashboardFilterOptions() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const [employees, services, products, categories] = await Promise.all([
    supabase.from('employees').select('id, full_name, color').eq('business_id', businessId).eq('is_active', true),
    supabase.from('services').select('id, name').eq('business_id', businessId).eq('is_active', true),
    supabase.from('products').select('id, name, category_id').eq('business_id', businessId).eq('is_active', true),
    supabase.from('categories').select('id, name, type').eq('business_id', businessId),
  ])

  return {
    employees: employees.data ?? [],
    services: services.data ?? [],
    products: products.data ?? [],
    categories: categories.data ?? [],
  }
}