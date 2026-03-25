// src/components/app/appointment-card.tsx
'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, Clock, X, Trash2, AlertCircle, ChevronDown, User, Scissors, DollarSign, FileText, RefreshCw } from 'lucide-react'
import { updateAppointmentStatus, deleteAppointment } from '@/lib/actions/appointments'
import type { AppointmentFull } from '@/lib/types'
import { format, parseISO } from 'date-fns'
import { es } from 'date-fns/locale'

type Props = {
  appointment: AppointmentFull
  onUpdated: (apt: AppointmentFull) => void
  onDeleted: (id: string) => void
  onReschedule?: (apt: AppointmentFull) => void
}

const STATUS_CONFIG: Record<string, { label: string; dot: string; text: string }> = {
  scheduled:   { label: 'Programada',  dot: 'bg-blue-400',    text: 'text-blue-400' },
  confirmed:   { label: 'Confirmada',  dot: 'bg-blue-400',    text: 'text-blue-400' },
  in_progress: { label: 'En curso',    dot: 'bg-amber-400',   text: 'text-amber-400' },
  completed:   { label: 'Completada',  dot: 'bg-emerald-400', text: 'text-emerald-400' },
  cancelled:   { label: 'Cancelada',   dot: 'bg-zinc-500',    text: 'text-muted-foreground' },
  no_show:     { label: 'No asistió',  dot: 'bg-red-500',     text: 'text-destructive' },
}

const STATUS_ACTIONS = [
  { key: 'confirmed',   label: 'Confirmar',   icon: Check,        color: 'text-blue-400' },
  { key: 'in_progress', label: 'En curso',    icon: Clock,        color: 'text-amber-400' },
  { key: 'completed',   label: 'Completada',  icon: Check,        color: 'text-emerald-400' },
  { key: 'no_show',     label: 'No asistió',  icon: AlertCircle,  color: 'text-zinc-400' },
  { key: 'cancelled',   label: 'Cancelar',    icon: X,            color: 'text-destructive' },
]

export function AppointmentCard({ appointment: apt, onUpdated, onDeleted, onReschedule }: Props) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const status = STATUS_CONFIG[apt.status] ?? STATUS_CONFIG.scheduled
  const empColor = apt.employees?.color ?? '#6366f1'
  const startTime = format(parseISO(apt.starts_at), 'HH:mm')
  const endTime = format(parseISO(apt.ends_at), 'HH:mm')

  async function handleStatus(newStatus: string) {
    setLoading(true)
    setMenuOpen(false)
    setDetailOpen(false)
    try {
      const updated = await updateAppointmentStatus(apt.id, newStatus)
      onUpdated(updated as AppointmentFull)
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    setMenuOpen(false)
    setDetailOpen(false)
    setConfirmDelete(false)
    onDeleted(apt.id)
    await deleteAppointment(apt.id)
  }

  // Portal para el popup — se renderiza en document.body
  const detailPortal = detailOpen ? createPortal(
    <>
      <div
        style={{ position: 'fixed', inset: 0, zIndex: 99998, backgroundColor: 'rgba(0,0,0,0.7)' }}
        onClick={() => { setDetailOpen(false); setConfirmDelete(false) }}
      />
      <div
        style={{
          position: 'fixed',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 99999,
          width: '100%',
          maxWidth: '400px',
          backgroundColor: 'hsl(0,0%,9%)',
          border: '1px solid hsl(0,0%,16%)',
          borderRadius: '12px',
          boxShadow: '0 25px 50px rgba(0,0,0,0.8)',
          padding: '20px',
          maxHeight: '90vh',
          overflowY: 'auto',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: apt.status === 'completed' ? '#34d399' : apt.status === 'cancelled' ? '#71717a' : apt.status === 'in_progress' ? '#fbbf24' : apt.status === 'no_show' ? '#ef4444' : '#60a5fa' }} />
              <span style={{ fontSize: '11px', color: apt.status === 'completed' ? '#34d399' : apt.status === 'cancelled' ? '#71717a' : apt.status === 'in_progress' ? '#fbbf24' : apt.status === 'no_show' ? '#ef4444' : '#60a5fa' }}>
                {status.label}
              </span>
            </div>
            <p style={{ fontSize: '18px', fontWeight: 600, color: 'white', margin: 0 }}>
              {startTime} – {endTime}
            </p>
            <p style={{ fontSize: '12px', color: '#888', margin: 0, textTransform: 'capitalize' }}>
              {format(parseISO(apt.starts_at), "EEEE d 'de' MMMM", { locale: es })}
            </p>
          </div>
          <button
            onClick={() => { setDetailOpen(false); setConfirmDelete(false) }}
            style={{ color: '#888', background: 'none', border: 'none', cursor: 'pointer', padding: '4px' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Info */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '16px' }}>
          {[
            { icon: <User size={14} />, label: 'Cliente', value: apt.customers?.full_name ?? '—' },
            { icon: <Scissors size={14} />, label: 'Servicio', value: `${apt.services?.name ?? '—'} (${apt.services?.duration_min ?? 0} min)` },
            { icon: <div style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: empColor, flexShrink: 0 }} />, label: 'Empleado', value: apt.employees?.full_name ?? '—' },
            { icon: <DollarSign size={14} />, label: 'Total', value: `$${(apt.total ?? apt.price ?? 0).toLocaleString('es-CO')}` },
          ].map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ color: '#888', flexShrink: 0 }}>{item.icon}</div>
              <div>
                <p style={{ fontSize: '11px', color: '#888', margin: 0 }}>{item.label}</p>
                <p style={{ fontSize: '14px', color: i === 3 ? '#ef4444' : 'white', margin: 0, fontWeight: i === 3 ? 600 : 400 }}>{item.value}</p>
              </div>
            </div>
          ))}
          {apt.notes && (
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div style={{ color: '#888', flexShrink: 0, marginTop: '2px' }}><FileText size={14} /></div>
              <div>
                <p style={{ fontSize: '11px', color: '#888', margin: 0 }}>Notas</p>
                <p style={{ fontSize: '14px', color: 'white', margin: 0 }}>{apt.notes}</p>
              </div>
            </div>
          )}
        </div>

        {/* Cambiar estado */}
        <div style={{ borderTop: '1px solid hsl(0,0%,16%)', paddingTop: '12px', marginBottom: '12px' }}>
          <p style={{ fontSize: '10px', color: '#888', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '8px' }}>
            Cambiar estado
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
            {STATUS_ACTIONS.filter((a) => a.key !== apt.status).map((action) => {
              const Icon = action.icon
              return (
                <button
                  key={action.key}
                  onClick={() => handleStatus(action.key)}
                  disabled={loading}
                  style={{
                    display: 'flex', alignItems: 'center', gap: '8px',
                    padding: '7px 10px', borderRadius: '6px',
                    border: '1px solid hsl(0,0%,16%)',
                    background: 'none', cursor: 'pointer', color: 'white',
                    fontSize: '12px', transition: 'background 0.15s',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <Icon size={11} className={action.color} />
                  {action.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Acciones */}
        <div style={{ display: 'flex', gap: '8px' }}>
          {onReschedule && (
            <button
              onClick={() => { setDetailOpen(false); onReschedule(apt) }}
              style={{
                flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center',
                gap: '6px', padding: '8px', borderRadius: '6px',
                border: '1px solid rgba(239,68,68,0.4)', background: 'none',
                color: '#ef4444', fontSize: '12px', cursor: 'pointer', fontWeight: 500,
              }}
            >
              <RefreshCw size={12} /> Re-agendar
            </button>
          )}
          <button
            onClick={() => setConfirmDelete(true)}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              gap: '6px', padding: '8px 12px', borderRadius: '6px',
              border: '1px solid rgba(239,68,68,0.3)', background: 'none',
              color: '#ef4444', fontSize: '12px', cursor: 'pointer',
            }}
          >
            <Trash2 size={12} /> Eliminar
          </button>
        </div>

        {/* Confirmar eliminación */}
        {confirmDelete && (
          <div style={{ marginTop: '10px', border: '1px solid rgba(239,68,68,0.3)', borderRadius: '6px', padding: '12px', backgroundColor: 'rgba(239,68,68,0.05)' }}>
            <p style={{ fontSize: '12px', color: '#ef4444', fontWeight: 500, marginBottom: '8px' }}>
              ¿Eliminar esta cita permanentemente?
            </p>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                onClick={handleDelete}
                style={{ flex: 1, padding: '6px', borderRadius: '4px', border: 'none', backgroundColor: 'rgba(239,68,68,0.2)', color: '#ef4444', fontSize: '12px', cursor: 'pointer', fontWeight: 500 }}
              >
                Sí, eliminar
              </button>
              <button
                onClick={() => setConfirmDelete(false)}
                style={{ flex: 1, padding: '6px', borderRadius: '4px', border: '1px solid hsl(0,0%,16%)', background: 'none', color: '#888', fontSize: '12px', cursor: 'pointer' }}
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body
  ) : null

  return (
    <>
      {/* Tarjeta */}
      <div
        className="h-full rounded-md border flex flex-col relative cursor-pointer overflow-visible"
        style={{ backgroundColor: empColor + '18', borderColor: empColor + '60' }}
        onClick={() => setDetailOpen(true)}
      >
        <div
          className="absolute left-0 top-0 bottom-0 w-1 rounded-l-md"
          style={{ backgroundColor: empColor }}
        />
        <div className="pl-3 pr-6 py-1.5 flex flex-col gap-0.5 h-full min-w-0">
          <p className="text-[11px] text-muted-foreground font-medium leading-none">
            {startTime} – {endTime}
          </p>
          <p className="text-xs font-semibold text-foreground leading-tight truncate">
            {apt.customers?.full_name ?? 'Cliente'}
          </p>
          <p className="text-[11px] text-muted-foreground leading-tight truncate">
            {apt.services?.name ?? 'Servicio'}
          </p>
          <div className="flex items-center gap-1 mt-auto pt-0.5">
            <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${status.dot}`} />
            <span className={`text-[10px] leading-none ${status.text}`}>
              {status.label}
            </span>
          </div>
        </div>

        {/* Botón menú */}
        <button
          className="absolute top-1.5 right-1 p-0.5 rounded hover:bg-white/10 transition-colors z-10"
          onClick={(e) => {
            e.stopPropagation()
            setMenuOpen((o) => !o)
            setConfirmDelete(false)
          }}
        >
          <ChevronDown size={12} className="text-foreground/60" />
        </button>

        {/* Dropdown rápido */}
        {menuOpen && (
          <>
            <div
              className="fixed inset-0 z-40"
              onClick={(e) => { e.stopPropagation(); setMenuOpen(false) }}
            />
            <div
              className="absolute right-0 top-7 w-48 rounded-md border border-border shadow-2xl overflow-hidden z-50"
              style={{ backgroundColor: 'hsl(0,0%,9%)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {STATUS_ACTIONS.filter((a) => a.key !== apt.status).map((action) => {
                const Icon = action.icon
                return (
                  <button
                    key={action.key}
                    onClick={() => handleStatus(action.key)}
                    disabled={loading}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-foreground hover:bg-white/5 transition-colors"
                  >
                    <Icon size={12} className={action.color} />
                    {action.label}
                  </button>
                )
              })}
              <div className="border-t border-border mt-1">
                <button
                  onClick={() => { setMenuOpen(false); setConfirmDelete(true); setDetailOpen(true) }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-destructive hover:bg-white/5 transition-colors"
                >
                  <Trash2 size={12} /> Eliminar cita
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Portal del popup — renderizado en document.body */}
      {detailPortal}
    </>
  )
}