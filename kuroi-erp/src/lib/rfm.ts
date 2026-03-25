// src/lib/rfm.ts
import type { Customer } from '@/lib/types'

export type RFMBadge = {
  label: string
  color: string
  bg: string
  border: string
  description: string
}

const THRESHOLDS = {
  VIP_VISITS: 4,
  VIP_SPEND: 200000,
  AT_RISK_DAYS: 30,
  NEW_DAYS: 7,
}

export function getRFMBadge(customer: Customer): RFMBadge | null {
  const now = new Date()

  // 1. EN RIESGO primero
  if (customer.last_visit_at) {
    const lastVisit = new Date(customer.last_visit_at)
    const daysSinceVisit = Math.floor(
      (now.getTime() - lastVisit.getTime()) / (1000 * 60 * 60 * 24)
    )
    if (daysSinceVisit >= THRESHOLDS.AT_RISK_DAYS) {
      return {
        label: 'En riesgo',
        color: 'text-destructive',
        bg: 'bg-destructive/10',
        border: 'border-destructive/30',
        description: `Sin visita hace ${daysSinceVisit} días`,
      }
    }
  }

  // 2. VIP
  if (customer.visit_count >= THRESHOLDS.VIP_VISITS) {
    return {
      label: 'VIP',
      color: 'text-amber-400',
      bg: 'bg-amber-400/10',
      border: 'border-amber-400/30',
      description: `${customer.visit_count} visitas`,
    }
  }

  // 3. NUEVO
  const createdAt = new Date(customer.created_at)
  const daysSinceCreated = Math.floor(
    (now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24)
  )
  if (daysSinceCreated <= THRESHOLDS.NEW_DAYS) {
    return {
      label: 'Nuevo',
      color: 'text-blue-400',
      bg: 'bg-blue-400/10',
      border: 'border-blue-400/30',
      description: 'Cliente registrado recientemente',
    }
  }

  return null
}

export function getRFMStats(customers: Customer[]) {
  let vip = 0, atRisk = 0, newCustomers = 0, regular = 0

  customers.forEach((c) => {
    const badge = getRFMBadge(c)
    if (!badge) { regular++; return }
    if (badge.label === 'VIP') vip++
    else if (badge.label === 'En riesgo') atRisk++
    else if (badge.label === 'Nuevo') newCustomers++
  })

  return { vip, atRisk, new: newCustomers, regular }
}