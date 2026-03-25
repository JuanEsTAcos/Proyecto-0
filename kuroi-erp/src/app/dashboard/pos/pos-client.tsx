// src/app/dashboard/pos/pos-client.tsx
'use client'

import { useState } from 'react'
import { Plus, ShoppingCart, LogOut, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { createOrder, updateOrderSession } from '@/lib/actions/pos'
import { OrderPanel } from '@/components/app/pos/order-panel'
import { CatalogPanel } from '@/components/app/pos/catalog-panel'
import { CheckoutModal } from '@/components/app/pos/checkout-modal'
import { PosLogin } from '@/components/app/pos/pos-login'
import { SessionCloseModal } from '@/components/app/pos/session-close-modal'
import type { PosOrder, PosSession, Employee, Customer, Service, Product, PaymentMethod } from '@/lib/types'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

type Props = {
  initialOrders: PosOrder[]
  employees: Employee[]
  services: Service[]
  products: Product[]
  customers: Customer[]
  paymentMethods: PaymentMethod[]
}

export function PosClient({
  initialOrders,
  employees,
  services,
  products,
  customers,
  paymentMethods,
}: Props) {
  const [session, setSession] = useState<PosSession | null>(null)
  const [sessionEmployee, setSessionEmployee] = useState<Employee | null>(null)
  const [orders, setOrders] = useState<PosOrder[]>(initialOrders)
  const [activeOrderId, setActiveOrderId] = useState<string | null>(
    initialOrders[0]?.id ?? null
  )
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [closeSessionOpen, setCloseSessionOpen] = useState(false)
  const [creatingOrder, setCreatingOrder] = useState(false)

  const activeOrder = orders.find((o) => o.id === activeOrderId) ?? null

  // Sin sesión → mostrar login
  if (!session || !sessionEmployee) {
    return (
      <PosLogin
        employees={employees}
        onSessionOpened={(sess, emp) => {
          setSession(sess)
          setSessionEmployee(emp)
        }}
      />
    )
  }

  async function handleNewOrder() {
    if (!session) return
    setCreatingOrder(true)
    try {
      const order = await createOrder(sessionEmployee!.id)
      await updateOrderSession(order.id, session.id)
      setOrders((prev) => [...prev, order as PosOrder])
      setActiveOrderId(order.id)
    } finally {
      setCreatingOrder(false)
    }
  }

  function handleOrderUpdated(updatedOrder: PosOrder) {
    setOrders((prev) =>
      prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o))
    )
  }

  function handleOrderCompleted(orderId: string) {
    setOrders((prev) => prev.filter((o) => o.id !== orderId))
    const remaining = orders.filter((o) => o.id !== orderId)
    setActiveOrderId(remaining[0]?.id ?? null)
    setCheckoutOpen(false)
  }

  const sessionTime = format(parseISO(session.opened_at), "hh:mm a", { locale: es })

  return (
    <div className="flex flex-col h-[calc(100vh-120px)] gap-4">
      {/* Header de sesión */}
      <div className="flex items-center justify-between bg-card border border-border rounded-lg px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0"
            style={{ backgroundColor: sessionEmployee.color ?? '#6366f1' }}
          >
            {sessionEmployee.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">{sessionEmployee.full_name}</p>
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock size={10} />
                Sesión activa desde {sessionTime}
              </p>
            </div>
          </div>
        </div>
        <button
          onClick={() => setCloseSessionOpen(true)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive transition-colors border border-border hover:border-destructive/30 px-3 py-1.5 rounded-md"
        >
          <LogOut size={12} />
          Cerrar sesión
        </button>
      </div>

      {/* Tabs de órdenes */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {orders.map((order, i) => (
          <button
            key={order.id}
            onClick={() => setActiveOrderId(order.id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm border transition-colors shrink-0 ${
              activeOrderId === order.id
                ? 'bg-primary/10 border-primary/40 text-primary font-medium'
                : 'bg-card border-border text-muted-foreground hover:text-foreground'
            }`}
          >
            <ShoppingCart size={13} />
            Orden #{order.order_number ?? i + 1}
            {order.items && order.items.length > 0 && (
              <span className={`w-5 h-5 rounded-full text-[10px] flex items-center justify-center font-bold ${
                activeOrderId === order.id
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary text-muted-foreground'
              }`}>
                {order.items.length}
              </span>
            )}
          </button>
        ))}
        <Button
          onClick={handleNewOrder}
          disabled={creatingOrder}
          className="bg-primary hover:bg-primary/90 h-9 gap-2 text-sm shrink-0"
        >
          <Plus size={14} />
          {creatingOrder ? 'Creando...' : 'Nueva orden'}
        </Button>
      </div>

      {/* Sin órdenes */}
      {!activeOrder ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-4">
          <ShoppingCart size={48} className="text-muted-foreground/20" />
          <div className="text-center">
            <p className="text-sm font-medium text-muted-foreground">No hay órdenes abiertas</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Crea una nueva orden para comenzar</p>
          </div>
          <Button
            onClick={handleNewOrder}
            disabled={creatingOrder}
            className="bg-primary hover:bg-primary/90 h-9 gap-2"
          >
            <Plus size={14} />
            Nueva orden
          </Button>
        </div>
      ) : (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 overflow-hidden">
          <CatalogPanel
            order={activeOrder}
            services={services}
            products={products}
            employees={employees.filter((e) => ['barber', 'manicurist'].includes(e.role))}
            onOrderUpdated={handleOrderUpdated}
          />
          <OrderPanel
            order={activeOrder}
            customers={customers}
            employees={employees}
            onOrderUpdated={handleOrderUpdated}
            onCheckout={() => setCheckoutOpen(true)}
            onCancelled={() => handleOrderCompleted(activeOrder.id)}
          />
        </div>
      )}

      {/* Modal checkout */}
      {activeOrder && (
        <CheckoutModal
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          order={activeOrder}
          paymentMethods={paymentMethods}
          customers={customers}
          onCompleted={() => handleOrderCompleted(activeOrder.id)}
        />
      )}

      {/* Modal cierre de sesión */}
      {closeSessionOpen && (
        <SessionCloseModal
          session={session}
          employee={sessionEmployee}
          onClosed={() => {
            setSession(null)
            setSessionEmployee(null)
            setCloseSessionOpen(false)
            setOrders([])
            setActiveOrderId(null)
          }}
          onCancel={() => setCloseSessionOpen(false)}
        />
      )}
    </div>
  )
}