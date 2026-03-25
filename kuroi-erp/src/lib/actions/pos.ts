// src/lib/actions/pos.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { calculatePointsEarned, calculatePointsValue } from '@/lib/points'
import { subMinutes } from 'date-fns'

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

// ── Métodos de pago ───────────────────────────────────────────
export async function getPaymentMethods() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('payment_methods')
    .select('*')
    .eq('business_id', businessId)
    .eq('is_active', true)
    .order('created_at')

  if (error) throw error
  return data
}

export async function createPaymentMethod(input: {
  name: string
  type: string
  icon: string
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('payment_methods')
    .insert({ ...input, business_id: businessId })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function togglePaymentMethod(id: string, isActive: boolean) {
  const supabase = await createClient()
  const { error } = await supabase
    .from('payment_methods')
    .update({ is_active: isActive })
    .eq('id', id)
  if (error) throw error
}

// ── Órdenes POS ───────────────────────────────────────────────
export async function createOrder(employeeId: string) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('pos_orders')
    .insert({
      business_id: businessId,
      employee_id: employeeId,
      status: 'open',
    })
    .select('*, customer:customers(*)')
    .single()

  if (error) throw error
  return { ...data, items: [] }
}

export async function getOpenOrders() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('pos_orders')
    .select('*, customer:customers(*), items:pos_order_items(*)')
    .eq('business_id', businessId)
    .eq('status', 'open')
    .order('created_at')

  if (error) throw error
  return data
}

export async function updateOrderCustomer(orderId: string, customerId: string | null) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('pos_orders')
    .update({ customer_id: customerId })
    .eq('id', orderId)
    .select('*, customer:customers(*)')
    .single()

  if (error) throw error
  return data
}

// ── Items de la orden ─────────────────────────────────────────
export async function addItemToOrder(input: {
  order_id: string
  item_type: 'service' | 'product'
  service_id?: string
  product_id?: string
  employee_id?: string
  name: string
  unit_price: number
  quantity?: number
}) {
  const supabase = await createClient()
  const quantity = input.quantity ?? 1
  const subtotal = input.unit_price * quantity

  const { data, error } = await supabase
    .from('pos_order_items')
    .insert({
      order_id: input.order_id,
      item_type: input.item_type,
      service_id: input.service_id ?? null,
      product_id: input.product_id ?? null,
      employee_id: input.employee_id ?? null,
      name: input.name,
      quantity,
      unit_price: input.unit_price,
      discount: 0,
      subtotal,
    })
    .select()
    .single()

  if (error) throw error
  await recalculateOrder(input.order_id)
  return data
}

export async function updateItemDiscount(
  itemId: string,
  orderId: string,
  discount: number,
  discountType: 'amount' | 'percentage',
  unitPrice: number,
  quantity: number
) {
  const supabase = await createClient()

  const discountAmount = discountType === 'percentage'
    ? (unitPrice * quantity * discount) / 100
    : discount

  const subtotal = Math.max(0, unitPrice * quantity - discountAmount)

  const { error } = await supabase
    .from('pos_order_items')
    .update({ discount: discountAmount, subtotal, unit_price: unitPrice })
    .eq('id', itemId)

  if (error) throw error
  await recalculateOrder(orderId)
}

export async function updateItemPrice(
  itemId: string,
  orderId: string,
  newPrice: number,
  quantity: number
) {
  const supabase = await createClient()
  const subtotal = newPrice * quantity

  const { error } = await supabase
    .from('pos_order_items')
    .update({ unit_price: newPrice, subtotal, discount: 0 })
    .eq('id', itemId)

  if (error) throw error
  await recalculateOrder(orderId)
}

export async function removeItemFromOrder(itemId: string, orderId: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('pos_order_items')
    .delete()
    .eq('id', itemId)

  if (error) throw error
  await recalculateOrder(orderId)
}

async function recalculateOrder(orderId: string) {
  const supabase = await createClient()

  const { data: items } = await supabase
    .from('pos_order_items')
    .select('subtotal')
    .eq('order_id', orderId)

  const subtotal = (items ?? []).reduce((sum, i) => sum + i.subtotal, 0)

  await supabase
    .from('pos_orders')
    .update({ subtotal, total: subtotal })
    .eq('id', orderId)
}

// ── Checkout ──────────────────────────────────────────────────
export async function checkoutOrder(input: {
  orderId: string
  payments: { method_id: string; method_type: string; amount: number; reference?: string }[]
  tip: number
  pointsRedeemed: number
  customerId: string | null
}) {
  const supabase = await createClient()

  const { data: order } = await supabase
    .from('pos_orders')
    .select('*, items:pos_order_items(*)')
    .eq('id', input.orderId)
    .single()

  if (!order) throw new Error('Orden no encontrada')

  const pointsDiscount = calculatePointsValue(input.pointsRedeemed)
  const total = Math.max(0, order.subtotal - pointsDiscount + input.tip)

  // 1. Registrar pagos
  for (const payment of input.payments) {
    await supabase.from('pos_payments').insert({
      order_id: input.orderId,
      method: payment.method_type,
      amount: payment.amount,
      reference: payment.reference ?? null,
    })
  }

  // 2. Completar orden
  await supabase
    .from('pos_orders')
    .update({
      status: 'completed',
      tip: input.tip,
      discount: pointsDiscount,
      total,
      completed_at: new Date().toISOString(),
    })
    .eq('id', input.orderId)

  // 3. Descontar stock de productos
  const productItems = (order.items ?? []).filter(
    (i: any) => i.item_type === 'product' && i.product_id
  )
  for (const item of productItems) {
    await supabase.rpc('decrement_stock', {
      product_id: item.product_id,
      qty: item.quantity,
    })
  }

  // 4. Puntos — redimir y ganar
  if (input.customerId) {
    const { data: customer } = await supabase
      .from('customers')
      .select('points')
      .eq('id', input.customerId)
      .single()

    if (customer) {
      let newBalance = customer.points

      if (input.pointsRedeemed > 0) {
        newBalance -= input.pointsRedeemed
        await supabase.from('points_transactions').insert({
          business_id: order.business_id,
          customer_id: input.customerId,
          order_id: input.orderId,
          type: 'redeemed',
          points: -input.pointsRedeemed,
          description: `Redención en orden #${order.order_number}`,
          balance_after: newBalance,
        })
      }

      const pointsEarned = calculatePointsEarned(total)
      if (pointsEarned > 0) {
        newBalance += pointsEarned
        await supabase.from('points_transactions').insert({
          business_id: order.business_id,
          customer_id: input.customerId,
          order_id: input.orderId,
          type: 'earned',
          points: pointsEarned,
          description: `Compra orden #${order.order_number}`,
          balance_after: newBalance,
        })
      }

      await supabase
        .from('customers')
        .update({ points: newBalance })
        .eq('id', input.customerId)
    }
  }

  // 5. Crear appointment walk-in para servicios
  const serviceItems = (order.items ?? []).filter(
    (i: any) => i.item_type === 'service' && i.service_id && i.employee_id
  )

  for (const item of serviceItems) {
    try {
      const { data: service } = await supabase
        .from('services')
        .select('duration_min')
        .eq('id', item.service_id)
        .single()

      const duration = service?.duration_min ?? 30
      const endsAt = new Date()
      const startsAt = new Date(endsAt.getTime() - duration * 60000)

      // Verificar rol del empleado
      const { data: emp } = await supabase
        .from('employees')
        .select('role')
        .eq('id', item.employee_id)
        .single()

      if (!emp || !['barber', 'manicurist'].includes(emp.role)) continue

      await supabase.from('appointments').insert({
        business_id: order.business_id,
        customer_id: input.customerId ?? null,
        employee_id: item.employee_id,
        service_id: item.service_id,
        starts_at: startsAt.toISOString(),
        ends_at: endsAt.toISOString(),
        status: 'completed',
        price: item.unit_price,
        discount: item.discount ?? 0,
        tip: serviceItems.length > 0
          ? Math.round(input.tip / serviceItems.length)
          : 0,
        source: 'walk_in',
        notes: 'Venta directa desde POS',
      })
    } catch (err) {
      console.error('Error creando cita walk-in:', err)
    }
  }

  revalidatePath('/dashboard/pos')
  revalidatePath('/dashboard')
  return { success: true, total, orderId: input.orderId, orderNumber: order.order_number }
}

export async function cancelOrder(orderId: string) {
  const supabase = await createClient()
  await supabase
    .from('pos_orders')
    .update({ status: 'cancelled' })
    .eq('id', orderId)
  revalidatePath('/dashboard/pos')
}

// ── Puntos ────────────────────────────────────────────────────
export async function getCustomerPoints(customerId: string) {
  const supabase = await createClient()

  const { data: customer } = await supabase
    .from('customers')
    .select('id, full_name, phone, points, points_redeemed')
    .eq('id', customerId)
    .single()

  const { data: history } = await supabase
    .from('points_transactions')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false })
    .limit(10)

  return { customer, history: history ?? [] }
}

export async function adjustPoints(input: {
  customerId: string
  points: number
  type: 'adjusted' | 'bonus' | 'promotion' | 'referral' | 'social'
  description: string
  promotionId?: string
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data: customer } = await supabase
    .from('customers')
    .select('points')
    .eq('id', input.customerId)
    .single()

  if (!customer) throw new Error('Cliente no encontrado')

  const newBalance = Math.max(0, customer.points + input.points)

  await supabase
    .from('customers')
    .update({ points: newBalance })
    .eq('id', input.customerId)

  await supabase.from('points_transactions').insert({
    business_id: businessId,
    customer_id: input.customerId,
    type: input.type,
    points: input.points,
    description: input.description,
    balance_after: newBalance,
  })

  if (input.promotionId) {
    await supabase.rpc('increment_promotion_uses', { promo_id: input.promotionId })
  }

  return newBalance
}

// ── Promociones ───────────────────────────────────────────────
export async function getPromotions() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('points_promotions')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function createPromotion(input: {
  name: string
  description?: string
  type: string
  points_amount: number
  valid_from?: string
  valid_until?: string
  max_uses?: number
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('points_promotions')
    .insert({ ...input, business_id: businessId })
    .select()
    .single()

  if (error) throw error
  return data
}

export async function togglePromotion(id: string, isActive: boolean) {
  const supabase = await createClient()
  await supabase
    .from('points_promotions')
    .update({ is_active: isActive })
    .eq('id', id)
}

// ── Sesiones POS ──────────────────────────────────────────────
export async function openPosSession(employeeId: string, pin: string) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data: employee } = await supabase
    .from('employees')
    .select('id, full_name, pos_pin, is_active, color, role')
    .eq('id', employeeId)
    .eq('business_id', businessId)
    .single()

  if (!employee) throw new Error('Empleado no encontrado')
  if (!employee.is_active) throw new Error('Empleado inactivo')
  if (!employee.pos_pin) throw new Error('Este empleado no tiene PIN configurado')
  if (employee.pos_pin !== pin) throw new Error('PIN incorrecto')

  const { data: existingSession } = await supabase
    .from('pos_sessions')
    .select('*')
    .eq('employee_id', employeeId)
    .eq('status', 'open')
    .single()

  if (existingSession) return { session: existingSession, employee }

  const { data: session, error } = await supabase
    .from('pos_sessions')
    .insert({
      business_id: businessId,
      employee_id: employeeId,
      status: 'open',
    })
    .select()
    .single()

  if (error) throw error
  return { session, employee }
}

export async function closePosSession(sessionId: string, closingNotes?: string) {
  const supabase = await createClient()

  const { data: orders } = await supabase
    .from('pos_orders')
    .select('total, status')
    .eq('session_id', sessionId)
    .eq('status', 'completed')

  const totalRevenue = (orders ?? []).reduce((sum, o) => sum + (o.total ?? 0), 0)
  const totalOrders = (orders ?? []).length

  const { data, error } = await supabase
    .from('pos_sessions')
    .update({
      status: 'closed',
      closed_at: new Date().toISOString(),
      closing_notes: closingNotes ?? null,
      total_orders: totalOrders,
      total_revenue: totalRevenue,
    })
    .eq('id', sessionId)
    .select()
    .single()

  if (error) throw error
  revalidatePath('/dashboard/pos')
  return { session: data, totalOrders, totalRevenue }
}

export async function getSessionStats(sessionId: string) {
  const supabase = await createClient()

  const { data: orders } = await supabase
    .from('pos_orders')
    .select('*, items:pos_order_items(*)')
    .eq('session_id', sessionId)
    .eq('status', 'completed')

  const completedOrders = orders ?? []
  const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.total ?? 0), 0)
  const totalTips = completedOrders.reduce((sum, o) => sum + (o.tip ?? 0), 0)

  const { data: payments } = await supabase
    .from('pos_payments')
    .select('method, amount')
    .in('order_id', completedOrders.map((o) => o.id))

  const paymentsByMethod: Record<string, number> = {}
  ;(payments ?? []).forEach((p) => {
    paymentsByMethod[p.method] = (paymentsByMethod[p.method] ?? 0) + p.amount
  })

  return {
    totalOrders: completedOrders.length,
    totalRevenue,
    totalTips,
    paymentsByMethod,
    orders: completedOrders,
  }
}

export async function updateOrderSession(orderId: string, sessionId: string) {
  const supabase = await createClient()
  await supabase
    .from('pos_orders')
    .update({ session_id: sessionId })
    .eq('id', orderId)
}

export async function getSessionDetail(sessionId: string) {
  const supabase = await createClient()

  const { data: session } = await supabase
    .from('pos_sessions')
    .select('*, employee:employees(id, full_name, color, role)')
    .eq('id', sessionId)
    .single()

  if (!session) throw new Error('Sesión no encontrada')

  const { data: orders } = await supabase
    .from('pos_orders')
    .select(`*, customer:customers(id, full_name, phone), items:pos_order_items(*)`)
    .eq('session_id', sessionId)
    .order('created_at')

  const completedOrders = (orders ?? []).filter((o) => o.status === 'completed')

  const { data: payments } = await supabase
    .from('pos_payments')
    .select('*')
    .in('order_id', completedOrders.map((o) => o.id))

  const totalRevenue = completedOrders.reduce((sum, o) => sum + (o.total ?? 0), 0)
  const totalTips = completedOrders.reduce((sum, o) => sum + (o.tip ?? 0), 0)
  const totalDiscount = completedOrders.reduce((sum, o) => sum + (o.discount ?? 0), 0)

  const paymentsByMethod: Record<string, number> = {}
  ;(payments ?? []).forEach((p) => {
    paymentsByMethod[p.method] = (paymentsByMethod[p.method] ?? 0) + p.amount
  })

  const itemsSummary: Record<string, { name: string; type: string; count: number; revenue: number }> = {}
  completedOrders.forEach((order) => {
    ;(order.items ?? []).forEach((item: any) => {
      const key = item.name
      if (!itemsSummary[key]) {
        itemsSummary[key] = { name: item.name, type: item.item_type, count: 0, revenue: 0 }
      }
      itemsSummary[key].count += item.quantity
      itemsSummary[key].revenue += item.subtotal
    })
  })

  return {
    session,
    orders: orders ?? [],
    completedOrders,
    payments: payments ?? [],
    totalRevenue,
    totalTips,
    totalDiscount,
    paymentsByMethod,
    itemsSummary: Object.values(itemsSummary).sort((a, b) => b.revenue - a.revenue),
  }
}

export async function getAllSessions() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('pos_sessions')
    .select('*, employee:employees(id, full_name, color, role)')
    .eq('business_id', businessId)
    .order('opened_at', { ascending: false })
    .limit(50)

  if (error) throw error
  return data
}

export async function deleteSession(sessionId: string) {
  const supabase = await createClient()

  const { data: orders } = await supabase
    .from('pos_orders')
    .select('id')
    .eq('session_id', sessionId)

  const orderIds = (orders ?? []).map((o) => o.id)

  if (orderIds.length > 0) {
    await supabase.from('pos_payments').delete().in('order_id', orderIds)
    await supabase.from('pos_order_items').delete().in('order_id', orderIds)
    await supabase.from('points_transactions').delete().in('order_id', orderIds)

    const { data: session } = await supabase
      .from('pos_sessions')
      .select('opened_at, closed_at, employee_id')
      .eq('id', sessionId)
      .single()

    if (session) {
      await supabase
        .from('appointments')
        .delete()
        .eq('source', 'walk_in')
        .eq('employee_id', session.employee_id)
        .gte('created_at', session.opened_at)
        .lte('created_at', session.closed_at ?? new Date().toISOString())
    }

    await supabase.from('pos_orders').delete().in('id', orderIds)
  }

  const { error } = await supabase
    .from('pos_sessions')
    .delete()
    .eq('id', sessionId)

  if (error) throw error
  revalidatePath('/dashboard/sessions')
}