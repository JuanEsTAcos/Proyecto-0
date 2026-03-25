// src/app/dashboard/pos/page.tsx
import { getOpenOrders, getPaymentMethods } from '@/lib/actions/pos'
import { getEmployees } from '@/lib/actions/employees'
import { getServices } from '@/lib/actions/catalog'
import { getProducts } from '@/lib/actions/catalog'
import { getCustomers } from '@/lib/actions/customers'
import { PosClient } from './pos-client'

export default async function PosPage() {
  const [openOrders, employees, services, products, customers, paymentMethods] =
    await Promise.all([
      getOpenOrders(),
      getEmployees(),
      getServices(),
      getProducts(),
      getCustomers(),
      getPaymentMethods(),
    ])

  const activeEmployees = employees.filter(
  (e) => e.is_active && ['barber', 'manicurist', 'owner', 'admin'].includes(e.role)
)

if (activeEmployees.length === 0) {
  return (
    <div className="flex flex-col items-center justify-center h-64 gap-3">
      <p className="text-sm text-muted-foreground">
        No hay empleados activos disponibles para el POS
      </p>
      <p className="text-xs text-muted-foreground/60">
        Activa al menos un empleado con rol Barbero, Manicurista, Admin u Owner
      </p>
    </div>
  )
}

return (
  <PosClient
    initialOrders={openOrders}
    employees={activeEmployees}
    services={services}
    products={products}
    customers={customers}
    paymentMethods={paymentMethods}
  />
)
}