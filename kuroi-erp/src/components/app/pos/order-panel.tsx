// src/components/app/pos/order-panel.tsx
'use client'

import { useState } from 'react'
import { Trash2, Percent, DollarSign, User, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  removeItemFromOrder,
  updateItemDiscount,
  updateItemPrice,
  updateOrderCustomer,
  cancelOrder,
} from '@/lib/actions/pos'
import { calculatePointsValue } from '@/lib/points'
import type { PosOrder, PosOrderItem, Customer, Employee } from '@/lib/types'

type Props = {
  order: PosOrder
  customers: Customer[]
  employees: Employee[]
  onOrderUpdated: (order: PosOrder) => void
  onCheckout: () => void
  onCancelled: () => void
}

export function OrderPanel({
  order,
  customers,
  employees,
  onOrderUpdated,
  onCheckout,
  onCancelled,
}: Props) {
  const [customerSearch, setCustomerSearch] = useState(order.customer?.full_name ?? '')
  const [showCustomerSearch, setShowCustomerSearch] = useState(false)
  const [expandedItem, setExpandedItem] = useState<string | null>(null)
  const [discountType, setDiscountType] = useState<'amount' | 'percentage'>('percentage')
  const [discountValue, setDiscountValue] = useState('')
  const [newPrice, setNewPrice] = useState('')

  const items = order.items ?? []
  const fmt = (n: number) => `$${n.toLocaleString('es-CO')}`

  const filteredCustomers = customers.filter(
    (c) =>
      c.full_name.toLowerCase().includes(customerSearch.toLowerCase()) ||
      (c.phone ?? '').includes(customerSearch)
  )

  async function handleRemoveItem(item: PosOrderItem) {
    await removeItemFromOrder(item.id, order.id)
    const updatedItems = items.filter((i) => i.id !== item.id)
    const newSubtotal = updatedItems.reduce((sum, i) => sum + i.subtotal, 0)
    onOrderUpdated({ ...order, items: updatedItems, subtotal: newSubtotal, total: newSubtotal })
  }

  async function handleApplyDiscount(item: PosOrderItem) {
    const val = parseFloat(discountValue)
    if (isNaN(val) || val < 0) return

    await updateItemDiscount(item.id, order.id, val, discountType, item.unit_price, item.quantity)

    const discountAmount = discountType === 'percentage'
      ? (item.unit_price * item.quantity * val) / 100
      : val
    const newSubtotal = Math.max(0, item.unit_price * item.quantity - discountAmount)

    const updatedItems = items.map((i) =>
      i.id === item.id ? { ...i, discount: discountAmount, subtotal: newSubtotal } : i
    )
    const totalSubtotal = updatedItems.reduce((sum, i) => sum + i.subtotal, 0)
    onOrderUpdated({ ...order, items: updatedItems, subtotal: totalSubtotal, total: totalSubtotal })
    setDiscountValue('')
    setExpandedItem(null)
  }

  async function handleUpdatePrice(item: PosOrderItem) {
    const val = parseFloat(newPrice)
    if (isNaN(val) || val < 0) return

    await updateItemPrice(item.id, order.id, val, item.quantity)
    const updatedItems = items.map((i) =>
      i.id === item.id ? { ...i, unit_price: val, subtotal: val * i.quantity, discount: 0 } : i
    )
    const totalSubtotal = updatedItems.reduce((sum, i) => sum + i.subtotal, 0)
    onOrderUpdated({ ...order, items: updatedItems, subtotal: totalSubtotal, total: totalSubtotal })
    setNewPrice('')
    setExpandedItem(null)
  }

  async function handleSelectCustomer(customer: Customer) {
    await updateOrderCustomer(order.id, customer.id)
    onOrderUpdated({ ...order, customer_id: customer.id, customer })
    setCustomerSearch(customer.full_name)
    setShowCustomerSearch(false)
  }

  async function handleRemoveCustomer() {
    await updateOrderCustomer(order.id, null)
    onOrderUpdated({ ...order, customer_id: null, customer: null })
    setCustomerSearch('')
  }

  const employeeName = (id: string) =>
    employees.find((e) => e.id === id)?.full_name?.split(' ')[0] ?? '—'

  return (
    <div className="bg-card border border-border rounded-lg flex flex-col overflow-hidden">
      {/* Header orden */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold text-foreground">
            Orden #{order.order_number}
          </p>
          <button
            onClick={async () => {
              await cancelOrder(order.id)
              onCancelled()
            }}
            className="text-xs text-muted-foreground hover:text-destructive transition-colors"
          >
            Cancelar orden
          </button>
        </div>

        {/* Cliente */}
        <div className="space-y-1.5">
          <div className="relative">
            <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar cliente (opcional)..."
              value={customerSearch}
              onChange={(e) => {
                setCustomerSearch(e.target.value)
                setShowCustomerSearch(true)
                if (!e.target.value) handleRemoveCustomer()
              }}
              onFocus={() => setShowCustomerSearch(true)}
              className="pl-8 h-8 bg-background border-border text-sm"
            />
          </div>

          {showCustomerSearch && customerSearch && !order.customer && (
            <div
              className="rounded-md border border-border overflow-hidden"
              style={{ backgroundColor: 'hsl(0,0%,9%)' }}
            >
              <div className="overflow-y-auto" style={{ maxHeight: '140px' }}>
                {filteredCustomers.slice(0, 6).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCustomer(c)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-foreground text-xs font-medium">{c.full_name}</p>
                        {c.phone && <p className="text-muted-foreground text-xs">{c.phone}</p>}
                      </div>
                      {c.points > 0 && (
                        <span className="text-[10px] text-amber-400 font-medium">
                          {c.points} pts
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {order.customer && (
            <div className="flex items-center justify-between bg-primary/5 border border-primary/20 rounded-md px-3 py-1.5">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-full bg-primary/20 flex items-center justify-center text-[9px] font-bold text-primary">
                  {order.customer.full_name[0]}
                </div>
                <span className="text-xs text-foreground font-medium">
                  {order.customer.full_name}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {(order.customer as any).points > 0 && (
                  <span className="text-[10px] text-amber-400 font-semibold">
                    {(order.customer as any).points} pts ≈ {fmt(calculatePointsValue((order.customer as any).points))}
                  </span>
                )}
                <button onClick={handleRemoveCustomer} className="text-muted-foreground hover:text-destructive text-xs">✕</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Items */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {items.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-10 text-center">
            <p className="text-xs text-muted-foreground">Agrega servicios o productos</p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id} className="bg-secondary/30 border border-border rounded-lg overflow-hidden">
              <div className="flex items-center justify-between p-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{item.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-muted-foreground">
                      {fmt(item.unit_price)} × {item.quantity}
                    </span>
                    {item.employee_id && (
                      <span className="text-xs text-muted-foreground">
                        · {employeeName(item.employee_id)}
                      </span>
                    )}
                    {item.discount > 0 && (
                      <span className="text-xs text-emerald-400">
                        -{fmt(item.discount)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 ml-2">
                  <span className="text-sm font-semibold text-primary shrink-0">
                    {fmt(item.subtotal)}
                  </span>
                  <button
                    onClick={() => setExpandedItem(expandedItem === item.id ? null : item.id)}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {expandedItem === item.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  <button
                    onClick={() => handleRemoveItem(item)}
                    className="text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>

              {/* Panel de descuento / precio */}
              {expandedItem === item.id && (
                <div className="border-t border-border p-3 space-y-3 bg-secondary/20">
                  {/* Editar precio */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Editar precio
                    </p>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        placeholder={String(item.unit_price)}
                        value={newPrice}
                        onChange={(e) => setNewPrice(e.target.value)}
                        className="h-7 text-xs bg-background border-border flex-1"
                      />
                      <Button
                        size="sm"
                        onClick={() => handleUpdatePrice(item)}
                        disabled={!newPrice}
                        className="h-7 text-xs bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 border border-blue-500/30 px-3"
                      >
                        <DollarSign size={11} />
                      </Button>
                    </div>
                  </div>

                  {/* Descuento */}
                  <div className="space-y-1.5">
                    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">
                      Descuento
                    </p>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => setDiscountType('percentage')}
                        style={discountType === 'percentage' ? { backgroundColor: '#4ade80', borderColor: '#4ade80', color: '#052e16' } : {}}
                        className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                          discountType === 'percentage' ? 'font-semibold' : 'border-border text-muted-foreground'
                        }`}
                      >
                        <Percent size={10} />
                      </button>
                      <button
                        onClick={() => setDiscountType('amount')}
                        style={discountType === 'amount' ? { backgroundColor: '#4ade80', borderColor: '#4ade80', color: '#052e16' } : {}}
                        className={`px-2.5 py-1 rounded text-xs border transition-colors ${
                          discountType === 'amount' ? 'font-semibold' : 'border-border text-muted-foreground'
                        }`}
                      >
                        <DollarSign size={10} />
                      </button>
                      <Input
                        type="number"
                        placeholder={discountType === 'percentage' ? '0%' : '$0'}
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        className="h-7 text-xs bg-background border-border flex-1"
                        min="0"
                        max={discountType === 'percentage' ? '100' : undefined}
                      />
                      <Button
                        size="sm"
                        onClick={() => handleApplyDiscount(item)}
                        disabled={!discountValue}
                        className="h-7 text-xs bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 px-3"
                      >
                        ✓
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Totales + cobrar */}
      <div className="border-t border-border p-4 space-y-3">
        <div className="space-y-1.5">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Subtotal</span>
            <span className="text-foreground">{fmt(order.subtotal ?? 0)}</span>
          </div>
          {(order.discount ?? 0) > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-emerald-400">Descuento</span>
              <span className="text-emerald-400">-{fmt(order.discount ?? 0)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-semibold border-t border-border pt-1.5">
            <span className="text-foreground">Total</span>
            <span className="text-primary">{fmt(order.total ?? 0)}</span>
          </div>
        </div>

        <Button
          onClick={onCheckout}
          disabled={items.length === 0}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold h-11"
        >
          Cobrar {fmt(order.total ?? 0)}
        </Button>
      </div>
    </div>
  )
}