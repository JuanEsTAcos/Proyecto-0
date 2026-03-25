// src/lib/points.ts

export const POINTS_CONFIG = {
  EARN_RATE: 1,        // 1 punto por cada $1.000 gastados
  POINT_VALUE: 145,    // 1 punto = $145 COP de descuento
  MIN_REDEEM: 1,       // Sin mínimo
}

export function calculatePointsEarned(total: number): number {
  return Math.floor(total / 1000) * POINTS_CONFIG.EARN_RATE
}

export function calculatePointsValue(points: number): number {
  return points * POINTS_CONFIG.POINT_VALUE
}

export function pointsNeededForAmount(amount: number): number {
  return Math.ceil(amount / POINTS_CONFIG.POINT_VALUE)
}