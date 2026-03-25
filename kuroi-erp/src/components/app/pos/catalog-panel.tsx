// src/components/app/pos/catalog-panel.tsx
'use client'

import { useState } from 'react'
import { Search, Scissors, Package } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { addItemToOrder } from '@/lib/actions/pos'
import type { PosOrder, PosOrderItem, Service, Product, Employee } from '@/lib/types'

type Props = {
  order: PosOrder
  services: Service[]
  products: Product[]
  employees: Employee[]
  onOrderUpdated: (order: PosOrder) => void
}

export function CatalogPanel({ order, services, products, employees, onOrderUpdated }: Props) {
  const [tab, setTab] = useState<'services' | 'products'>('services')
  const [search, setSearch] = useState('')
  const [selectedEmployee, setSelectedEmployee] = useState(
    employees.filter((e) => ['barber', 'manicurist'].includes(e.role))[0]?.id ?? order.employee_id
  )
  const [adding, setAdding] = useState<string | null>(null)

  const filteredServices = services.filter(
    (s) => s.name.toLowerCase().includes(search.toLowerCase()) && s.is_active
  )
  const filteredProducts = products.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) && p.is_active && p.stock > 0
  )

  async function handleAddService(service: Service) {
    setAdding(service.id)
    try {
      const newItem = await addItemToOrder({
        order_id: order.id,
        item_type: 'service',
        service_id: service.id,
        employee_id: selectedEmployee,
        name: service.name,
        unit_price: service.price,
      })

      const item: PosOrderItem = {
        id: newItem.id,
        order_id: newItem.order_id,
        item_type: 'service',
        service_id: newItem.service_id,
        product_id: null,
        employee_id: newItem.employee_id,
        name: newItem.name,
        quantity: newItem.quantity,
        unit_price: newItem.unit_price,
        discount: newItem.discount,
        subtotal: newItem.subtotal,
      }

      const newSubtotal = (order.subtotal ?? 0) + service.price
      onOrderUpdated({
        ...order,
        items: [...(order.items ?? []), item],
        subtotal: newSubtotal,
        total: newSubtotal,
      })
    } finally {
      setAdding(null)
    }
  }

  async function handleAddProduct(product: Product) {
    setAdding(product.id)
    try {
      const newItem = await addItemToOrder({
        order_id: order.id,
        item_type: 'product',
        product_id: product.id,
        name: product.name,
        unit_price: product.price,
      })

      const item: PosOrderItem = {
        id: newItem.id,
        order_id: newItem.order_id,
        item_type: 'product',
        service_id: null,
        product_id: newItem.product_id,
        employee_id: null,
        name: newItem.name,
        quantity: newItem.quantity,
        unit_price: newItem.unit_price,
        discount: newItem.discount,
        subtotal: newItem.subtotal,
      }

      const newSubtotal = (order.subtotal ?? 0) + product.price
      onOrderUpdated({
        ...order,
        items: [...(order.items ?? []), item],
        subtotal: newSubtotal,
        total: newSubtotal,
      })
    } finally {
      setAdding(null)
    }
  }

  return (
    <div className="bg-card border border-border rounded-lg flex flex-col overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-border space-y-3">
        <div className="flex gap-1 bg-secondary/50 rounded-lg p-1">
          {(['services', 'products'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
                tab === t
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {t === 'services' ? <Scissors size={12} /> : <Package size={12} />}
              {t === 'services' ? 'Servicios' : 'Productos'}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search
            size={13}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            placeholder={`Buscar ${tab === 'services' ? 'servicio' : 'producto'}...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 h-8 bg-background border-border text-sm"
          />
        </div>

        {/* Selector de empleado para servicios */}
        {tab === 'services' && (
          <select
            value={selectedEmployee}
            onChange={(e) => setSelectedEmployee(e.target.value)}
            className="w-full h-8 px-2 rounded-md border border-border text-sm"
            style={{
              backgroundColor: 'hsl(0,0%,9%)',
              color: 'white',
              borderColor: 'hsl(0,0%,16%)',
              colorScheme: 'dark',
            }}
          >
            {employees
              .filter((e) => ['barber', 'manicurist'].includes(e.role))
              .map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name}
                </option>
              ))}
          </select>
        )}
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {tab === 'services' ? (
          filteredServices.length === 0 ? (
            <p className="text-center text-xs text-muted-foreground py-8">Sin servicios</p>
          ) : (
            filteredServices.map((service) => (
              <button
                key={service.id}
                onClick={() => handleAddService(service)}
                disabled={adding === service.id}
                className="w-full flex items-center justify-between p-3 rounded-lg border border-border hover:bg-secondary/50 hover:border-primary/30 transition-colors text-left group"
              >
                <div>
                  <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                    {service.name}
                  </p>
                  <p className="text-xs text-muted-foreground">{service.duration_min} min</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-primary">
                    ${service.price.toLocaleString('es-CO')}
                  </p>
                  {adding === service.id && (
                    <p className="text-xs text-muted-foreground">Agregando...</p>
                  )}
                </div>
              </button>
            ))
          )
        ) : filteredProducts.length === 0 ? (
          <p className="text-center text-xs text-muted-foreground py-8">
            Sin productos con stock
          </p>
        ) : (
          filteredProducts.map((product) => (
            <button
              key={product.id}
              onClick={() => handleAddProduct(product)}
              disabled={adding === product.id}
              className="w-full flex items-center justify-between p-3 rounded-lg border border-border hover:bg-secondary/50 hover:border-primary/30 transition-colors text-left group"
            >
              <div>
                <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                  {product.name}
                </p>
                <p className="text-xs text-muted-foreground">Stock: {product.stock}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold text-primary">
                  ${product.price.toLocaleString('es-CO')}
                </p>
                {adding === product.id && (
                  <p className="text-xs text-muted-foreground">Agregando...</p>
                )}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  )
}