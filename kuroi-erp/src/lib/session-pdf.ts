// src/lib/session-pdf.ts
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

const METHOD_LABELS: Record<string, string> = {
  cash: 'Efectivo',
  card: 'Tarjeta',
  transfer: 'Transferencia',
  nequi: 'Nequi',
  daviplata: 'Daviplata',
  other: 'Otro',
}

const fmt = (n: number) => `$${n.toLocaleString('es-CO')}`

export function generateSessionPDF(data: any) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })

  const session = data.session
  const employee = session.employee
  const openedAt = format(parseISO(session.opened_at), "d 'de' MMMM yyyy - hh:mm a", { locale: es })
  const closedAt = session.closed_at
    ? format(parseISO(session.closed_at), "d 'de' MMMM yyyy - hh:mm a", { locale: es })
    : 'Sesión abierta'

  let y = 20

  // Header
  doc.setFillColor(239, 68, 68)
  doc.rect(0, 0, 210, 35, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(20)
  doc.setFont('helvetica', 'bold')
  doc.text('KUROI ERP', 20, 15)
  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  doc.text('Resumen de Sesión POS', 20, 24)
  doc.text(`Sesión #${session.id.slice(0, 8).toUpperCase()}`, 140, 15)
  doc.setFontSize(9)
  doc.text(`Generado: ${format(new Date(), "d/MM/yyyy HH:mm")}`, 140, 24)

  y = 48

  // Info de sesión
  doc.setTextColor(30, 30, 30)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text('Información de la sesión', 20, y)
  y += 7

  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(80, 80, 80)
  doc.text(`Cajero: ${employee?.full_name ?? '—'}`, 20, y)
  doc.text(`Rol: ${employee?.role ?? '—'}`, 120, y)
  y += 6
  doc.text(`Apertura: ${openedAt}`, 20, y)
  y += 6
  doc.text(`Cierre: ${closedAt}`, 20, y)
  if (session.closing_notes) {
    y += 6
    doc.text(`Notas: ${session.closing_notes}`, 20, y)
  }
  y += 10

  // Línea separadora
  doc.setDrawColor(220, 220, 220)
  doc.line(20, y, 190, y)
  y += 8

  // Resumen financiero
  doc.setTextColor(30, 30, 30)
  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.text('Resumen financiero', 20, y)
  y += 8

  const financialData = [
    ['Órdenes completadas', String(data.completedOrders.length)],
    ['Subtotal ventas', fmt(data.totalRevenue - data.totalTips)],
    ['Propinas', fmt(data.totalTips)],
    ['Descuentos / Puntos', fmt(data.totalDiscount)],
    ['TOTAL INGRESOS', fmt(data.totalRevenue)],
  ]

  autoTable(doc, {
    startY: y,
    head: [['Concepto', 'Valor']],
    body: financialData,
    theme: 'striped',
    headStyles: { fillColor: [239, 68, 68], textColor: 255, fontStyle: 'bold' },
    columnStyles: { 1: { halign: 'right' } },
    styles: { fontSize: 10 },
    margin: { left: 20, right: 20 },
  })

  y = (doc as any).lastAutoTable.finalY + 10

  // Métodos de pago
  if (Object.keys(data.paymentsByMethod).length > 0) {
    doc.setTextColor(30, 30, 30)
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.text('Métodos de pago', 20, y)
    y += 5

    const paymentData = Object.entries(data.paymentsByMethod).map(([method, amount]) => [
      METHOD_LABELS[method] ?? method,
      fmt(amount as number),
    ])

    autoTable(doc, {
      startY: y,
      head: [['Método', 'Total recibido']],
      body: paymentData,
      theme: 'striped',
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
      columnStyles: { 1: { halign: 'right' } },
      styles: { fontSize: 10 },
      margin: { left: 20, right: 20 },
    })

    y = (doc as any).lastAutoTable.finalY + 10
  }

  // Servicios y productos vendidos
  if (data.itemsSummary.length > 0) {
    if (y > 220) { doc.addPage(); y = 20 }

    doc.setTextColor(30, 30, 30)
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.text('Servicios y productos vendidos', 20, y)
    y += 5

    const itemsData = data.itemsSummary.map((item: any) => [
      item.name,
      item.type === 'service' ? 'Servicio' : 'Producto',
      String(item.count),
      fmt(item.revenue),
    ])

    autoTable(doc, {
      startY: y,
      head: [['Nombre', 'Tipo', 'Cantidad', 'Ingresos']],
      body: itemsData,
      theme: 'striped',
      headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: 'bold' },
      columnStyles: { 2: { halign: 'center' }, 3: { halign: 'right' } },
      styles: { fontSize: 10 },
      margin: { left: 20, right: 20 },
    })

    y = (doc as any).lastAutoTable.finalY + 10
  }

  // Detalle de órdenes
  if (data.completedOrders.length > 0) {
    if (y > 220) { doc.addPage(); y = 20 }

    doc.setTextColor(30, 30, 30)
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.text('Detalle de órdenes', 20, y)
    y += 5

    const ordersData = data.completedOrders.map((order: any) => [
      `#${order.order_number}`,
      order.customer?.full_name ?? 'Sin cliente',
      format(parseISO(order.created_at), 'HH:mm'),
      fmt(order.subtotal),
      order.tip > 0 ? fmt(order.tip) : '—',
      fmt(order.total),
    ])

    autoTable(doc, {
      startY: y,
      head: [['Orden', 'Cliente', 'Hora', 'Subtotal', 'Propina', 'Total']],
      body: ordersData,
      theme: 'striped',
      headStyles: { fillColor: [107, 114, 128], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
      },
      styles: { fontSize: 9 },
      margin: { left: 20, right: 20 },
    })
  }

  // Footer
  const pageCount = doc.getNumberOfPages()
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i)
    doc.setFontSize(8)
    doc.setTextColor(150, 150, 150)
    doc.text(`Página ${i} de ${pageCount}`, 20, 287)
    doc.text('Kuroi ERP — Sistema de gestión', 105, 287, { align: 'center' })
    doc.text(format(new Date(), 'dd/MM/yyyy HH:mm'), 190, 287, { align: 'right' })
  }

  return doc
}