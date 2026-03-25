// src/components/app/pos/checkout-modal.tsx
'use client'

import { useState, useRef } from 'react'
import { X, Plus, Trash2, Star, Printer, Check } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { checkoutOrder } from '@/lib/actions/pos'
import { calculatePointsEarned, calculatePointsValue, POINTS_CONFIG } from '@/lib/points'
import type { PosOrder, PaymentMethod, Customer } from '@/lib/types'

type Props = {
  open: boolean
  onClose: () => void
  order: PosOrder
  paymentMethods: PaymentMethod[]
  customers: Customer[]
  onCompleted: () => void
}

type PaymentEntry = {
  method_id: string
  method_type: string
  method_name: string
  method_icon: string
  amount: string
  reference: string
}

export function CheckoutModal({ open, onClose, order, paymentMethods, customers, onCompleted }: Props) {
  const [payments, setPayments] = useState<PaymentEntry[]>([])
  const [tip, setTip] = useState('')
  const [pointsToRedeem, setPointsToRedeem] = useState(0)
  const [loading, setLoading] = useState(false)
  const [completed, setCompleted] = useState(false)
  const [receiptData, setReceiptData] = useState<any>(null)
  const receiptRef = useRef<HTMLDivElement>(null)

  if (!open) return null

  const customer = order.customer as (Customer & { points?: number }) | null
  const customerPoints = customer?.points ?? 0
  const pointsDiscount = calculatePointsValue(pointsToRedeem)
  const tipAmount = parseFloat(tip || '0')
  const finalTotal = Math.max(0, (order.total ?? 0) - pointsDiscount + tipAmount)
  const totalPaid = payments.reduce((sum, p) => sum + parseFloat(p.amount || '0'), 0)
  const change = Math.max(0, totalPaid - finalTotal)
  const remaining = Math.max(0, finalTotal - totalPaid)
  const pointsEarned = calculatePointsEarned(finalTotal)

  const fmt = (n: number) => `$${n.toLocaleString('es-CO')}`

  function addPayment(method: PaymentMethod) {
    const existing = payments.find((p) => p.method_id === method.id)
    if (existing) return
    setPayments((prev) => [...prev, {
      method_id: method.id,
      method_type: method.type,
      method_name: method.name,
      method_icon: method.icon,
      amount: remaining > 0 ? String(remaining) : '',
      reference: '',
    }])
  }

  function updatePayment(index: number, field: 'amount' | 'reference', value: string) {
    setPayments((prev) => prev.map((p, i) => i === index ? { ...p, [field]: value } : p))
  }

  function removePayment(index: number) {
    setPayments((prev) => prev.filter((_, i) => i !== index))
  }

  function handlePointsChange(value: number) {
    const maxPoints = Math.min(customerPoints, Math.ceil((order.total ?? 0) / POINTS_CONFIG.POINT_VALUE))
    setPointsToRedeem(Math.max(0, Math.min(value, maxPoints)))
  }

  async function handleCheckout() {
    if (remaining > 0.01) return
    setLoading(true)
    try {
      const result = await checkoutOrder({
        orderId: order.id,
        payments: payments.map((p) => ({
          method_id: p.method_id,
          method_type: p.method_type,
          amount: parseFloat(p.amount || '0'),
          reference: p.reference || undefined,
        })),
        tip: tipAmount,
        pointsRedeemed: pointsToRedeem,
        customerId: order.customer_id,
      })

      setReceiptData({
        orderNumber: result.orderNumber,
        items: order.items ?? [],
        customer: customer?.full_name,
        subtotal: order.subtotal ?? 0,
        discount: pointsDiscount,
        tip: tipAmount,
        total: result.total,
        payments,
        change,
        pointsEarned,
        pointsRedeemed: pointsToRedeem,
        date: new Date().toLocaleString('es-CO'),
      })
      setCompleted(true)
    } finally {
      setLoading(false)
    }
  }

  function handlePrint() {
    if (!receiptRef.current) return
    const printContent = receiptRef.current.innerHTML
    const win = window.open('', '_blank', 'width=400,height=600')
    if (!win) return
    win.document.write(`
      <html>
        <head>
          <title>Factura #${receiptData?.orderNumber}</title>
          <style>
            body { font-family: monospace; font-size: 12px; padding: 20px; max-width: 300px; margin: 0 auto; }
            .center { text-align: center; }
            .bold { font-weight: bold; }
            .line { border-top: 1px dashed #000; margin: 8px 0; }
            .row { display: flex; justify-content: space-between; margin: 4px 0; }
            .large { font-size: 16px; font-weight: bold; }
          </style>
        </head>
        <body>${printContent}</body>
      </html>
    `)
    win.document.close()
    win.print()
    win.close()
  }

  return (
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 9998, backgroundColor: 'rgba(0,0,0,0.7)' }}
        onClick={onClose}
      />
      <div
        style={{
          position: 'fixed', left: '50%', top: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 9999, width: '100%', maxWidth: '520px',
          backgroundColor: 'hsl(0,0%,9%)',
          border: '1px solid hsl(0,0%,16%)',
          borderRadius: '12px', padding: '24px',
          maxHeight: '90vh', overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {!completed ? (
          <>
            {/* Header */}
            <div className="flex items-center justify-between mb-5">
              <div>
                <h2 className="text-base font-semibold text-foreground">Cobrar orden #{order.order_number}</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Total a cobrar: {fmt(finalTotal)}</p>
              </div>
              <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
                <X size={16} />
              </button>
            </div>

            {/* Resumen */}
            <div className="bg-secondary/30 rounded-lg p-3 space-y-1.5 mb-4">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-foreground">{fmt(order.subtotal ?? 0)}</span>
              </div>
              {pointsDiscount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-amber-400">Puntos ({pointsToRedeem} pts)</span>
                  <span className="text-amber-400">-{fmt(pointsDiscount)}</span>
                </div>
              )}
              {tipAmount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-emerald-400">Propina</span>
                  <span className="text-emerald-400">+{fmt(tipAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold border-t border-border pt-1.5">
                <span className="text-foreground">Total</span>
                <span className="text-primary">{fmt(finalTotal)}</span>
              </div>
            </div>

            {/* Puntos del cliente */}
            {customer && customerPoints > 0 && (
              <div className="bg-amber-400/10 border border-amber-400/30 rounded-lg p-3 mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <Star size={13} className="text-amber-400" />
                  <p className="text-xs font-medium text-amber-400">
                    {customer.full_name} tiene {customerPoints} puntos ≈ {fmt(calculatePointsValue(customerPoints))}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Label className="text-xs text-muted-foreground shrink-0">Redimir puntos:</Label>
                  <Input
                    type="number"
                    value={pointsToRedeem || ''}
                    onChange={(e) => handlePointsChange(parseInt(e.target.value || '0'))}
                    className="h-7 text-xs bg-background border-border flex-1"
                    min="0"
                    max={customerPoints}
                    placeholder="0"
                  />
                  <button
                    onClick={() => handlePointsChange(customerPoints)}
                    className="text-xs text-amber-400 hover:text-amber-300 shrink-0"
                  >
                    Todo
                  </button>
                  <button
                    onClick={() => setPointsToRedeem(0)}
                    className="text-xs text-muted-foreground hover:text-foreground shrink-0"
                  >
                    Limpiar
                  </button>
                </div>
              </div>
            )}

            {/* Propina */}
            <div className="mb-4">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground mb-2 block">
                Propina
              </Label>
              <div className="flex gap-2">
                {[0, 5000, 10000, 15000].map((t) => (
                  <button
                    key={t}
                    onClick={() => setTip(t === 0 ? '' : String(t))}
                    style={parseFloat(tip || '0') === t && t > 0 ? { backgroundColor: '#4ade80', borderColor: '#4ade80', color: '#052e16' } : {}}
                    className={`px-3 py-1.5 rounded-md text-xs border transition-colors ${
                      parseFloat(tip || '0') === t && t > 0
                        ? 'font-semibold'
                        : 'border-border text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {t === 0 ? 'Sin propina' : fmt(t)}
                  </button>
                ))}
                <Input
                  type="number"
                  placeholder="Otro monto"
                  value={tip}
                  onChange={(e) => setTip(e.target.value)}
                  className="h-8 text-xs bg-background border-border flex-1"
                  min="0"
                />
              </div>
            </div>

            {/* Métodos de pago */}
            <div className="mb-4">
              <Label className="text-xs uppercase tracking-widest text-muted-foreground mb-2 block">
                Métodos de pago
              </Label>
              <div className="flex flex-wrap gap-2 mb-3">
                {paymentMethods.map((method) => {
                  const alreadyAdded = payments.some((p) => p.method_id === method.id)
                  return (
                    <button
                      key={method.id}
                      onClick={() => addPayment(method)}
                      disabled={alreadyAdded}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs border transition-colors ${
                        alreadyAdded
                          ? 'border-primary/40 bg-primary/10 text-primary'
                          : 'border-border text-muted-foreground hover:text-foreground hover:border-primary/30'
                      }`}
                    >
                      <span>{method.icon}</span>
                      {method.name}
                    </button>
                  )
                })}
              </div>

              {/* Entradas de pago */}
              <div className="space-y-2">
                {payments.map((payment, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="text-sm w-6">{payment.method_icon}</span>
                    <span className="text-xs text-foreground w-24 shrink-0">{payment.method_name}</span>
                    <Input
                      type="number"
                      placeholder="Monto"
                      value={payment.amount}
                      onChange={(e) => updatePayment(i, 'amount', e.target.value)}
                      className="h-8 text-xs bg-background border-border flex-1"
                    />
                    {payment.method_type !== 'cash' && (
                      <Input
                        placeholder="Ref."
                        value={payment.reference}
                        onChange={(e) => updatePayment(i, 'reference', e.target.value)}
                        className="h-8 text-xs bg-background border-border w-24"
                      />
                    )}
                    <button onClick={() => removePayment(i)} className="text-muted-foreground hover:text-destructive">
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Estado del pago */}
            {payments.length > 0 && (
              <div className="bg-secondary/30 rounded-lg p-3 mb-4 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total pagado</span>
                  <span className={totalPaid >= finalTotal ? 'text-emerald-400' : 'text-destructive'}>
                    {fmt(totalPaid)}
                  </span>
                </div>
                {remaining > 0.01 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-destructive">Falta</span>
                    <span className="text-destructive">{fmt(remaining)}</span>
                  </div>
                )}
                {change > 0.01 && (
                  <div className="flex justify-between text-sm font-semibold">
                    <span className="text-emerald-400">Cambio</span>
                    <span className="text-emerald-400">{fmt(change)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Info puntos que ganará */}
            {customer && pointsEarned > 0 && (
              <p className="text-xs text-amber-400/80 mb-4">
                ⭐ {customer.full_name} ganará {pointsEarned} puntos con esta compra
              </p>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 border-border"
                onClick={onClose}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleCheckout}
                disabled={loading || payments.length === 0 || remaining > 0.01}
                className="flex-1 bg-primary hover:bg-primary/90 font-semibold"
              >
                {loading ? 'Procesando...' : `Cobrar ${fmt(finalTotal)}`}
              </Button>
            </div>
          </>
        ) : (
          /* Pantalla de éxito + factura */
          <>
            <div className="text-center mb-4">
              <div className="w-12 h-12 rounded-full bg-emerald-400/20 border-2 border-emerald-400/30 flex items-center justify-center mx-auto mb-3">
                <Check size={24} className="text-emerald-400" />
              </div>
              <h2 className="text-base font-semibold text-foreground">¡Pago exitoso!</h2>
              <p className="text-xs text-muted-foreground mt-1">Orden #{receiptData?.orderNumber} completada</p>
            </div>

            {/* Factura imprimible */}
            <div ref={receiptRef} className="bg-white text-black rounded-lg p-4 mb-4 text-xs font-mono">
              <div className="text-center mb-3">
                <p className="font-bold text-sm">KUROI ERP</p>
                <p>Factura #{receiptData?.orderNumber}</p>
                <p>{receiptData?.date}</p>
                {receiptData?.customer && <p>Cliente: {receiptData.customer}</p>}
              </div>
              <div className="border-t border-dashed border-black my-2" />
              {receiptData?.items.map((item: any, i: number) => (
                <div key={i} className="flex justify-between">
                  <span>{item.name} x{item.quantity}</span>
                  <span>${item.subtotal.toLocaleString('es-CO')}</span>
                </div>
              ))}
              <div className="border-t border-dashed border-black my-2" />
              <div className="flex justify-between"><span>Subtotal</span><span>${receiptData?.subtotal.toLocaleString('es-CO')}</span></div>
              {receiptData?.discount > 0 && <div className="flex justify-between"><span>Descuento puntos</span><span>-${receiptData?.discount.toLocaleString('es-CO')}</span></div>}
              {receiptData?.tip > 0 && <div className="flex justify-between"><span>Propina</span><span>+${receiptData?.tip.toLocaleString('es-CO')}</span></div>}
              <div className="flex justify-between font-bold text-sm mt-1"><span>TOTAL</span><span>${receiptData?.total.toLocaleString('es-CO')}</span></div>
              <div className="border-t border-dashed border-black my-2" />
              {receiptData?.payments.map((p: any, i: number) => (
                <div key={i} className="flex justify-between">
                  <span>{p.method_icon} {p.method_name}</span>
                  <span>${parseFloat(p.amount).toLocaleString('es-CO')}</span>
                </div>
              ))}
              {receiptData?.change > 0 && <div className="flex justify-between font-bold"><span>Cambio</span><span>${receiptData?.change.toLocaleString('es-CO')}</span></div>}
              {receiptData?.pointsEarned > 0 && (
                <div className="border-t border-dashed border-black mt-2 pt-2 text-center">
                  <p>⭐ Puntos ganados: {receiptData.pointsEarned}</p>
                  {receiptData?.pointsRedeemed > 0 && <p>Puntos canjeados: {receiptData.pointsRedeemed}</p>}
                </div>
              )}
              <div className="border-t border-dashed border-black mt-2 pt-2 text-center">
                <p>¡Gracias por tu visita!</p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1 border-border gap-2"
                onClick={handlePrint}
              >
                <Printer size={14} />
                Imprimir
              </Button>
              <Button
                onClick={onCompleted}
                className="flex-1 bg-primary hover:bg-primary/90"
              >
                Nueva orden
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  )
}