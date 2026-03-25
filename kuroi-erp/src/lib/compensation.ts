// src/lib/compensation.ts
import type { Employee } from '@/lib/types'

export function getCompensationLabel(employee: Employee): string {
  switch (employee.compensation_type) {
    case 'salary':
      return `Salario $${employee.salary_amount.toLocaleString('es-CO')}/mes`
    case 'commission':
      return `Comisión ${employee.commission_pct}%`
    case 'rent':
      return `Renta $${employee.rent_amount.toLocaleString('es-CO')}/${
        employee.rent_frequency === 'daily' ? 'día' :
        employee.rent_frequency === 'weekly' ? 'semana' : 'mes'
      }`
    case 'mixed':
      return `Salario + ${employee.commission_pct}% comisión`
    default:
      return '—'
  }
}

export function getCompensationColor(type: string): string {
  switch (type) {
    case 'salary':     return 'text-blue-400'
    case 'commission': return 'text-emerald-400'
    case 'rent':       return 'text-amber-400'
    case 'mixed':      return 'text-purple-400'
    default:           return 'text-muted-foreground'
  }
}

export function getRoleLabel(role: string): string {
  switch (role) {
    case 'owner':      return 'Dueño'
    case 'admin':      return 'Admin'
    case 'barber':     return 'Barbero'
    case 'manicurist': return 'Manicurista'
    case 'staff':      return 'Staff'
    default:           return role
  }
}