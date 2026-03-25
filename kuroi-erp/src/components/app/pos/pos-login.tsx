// src/components/app/pos/pos-login.tsx
'use client'

import { useState } from 'react'
import { Delete } from 'lucide-react'
import { openPosSession } from '@/lib/actions/pos'
import type { Employee, PosSession } from '@/lib/types'

type Props = {
  employees: Employee[]
  onSessionOpened: (session: PosSession, employee: Employee) => void
}

export function PosLogin({ employees, onSessionOpened }: Props) {
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function handleDigit(digit: string) {
    if (pin.length >= 4) return
    setPin((prev) => prev + digit)
    setError('')
  }

  function handleDelete() {
    setPin((prev) => prev.slice(0, -1))
    setError('')
  }

  function handleClear() {
    setPin('')
    setError('')
  }

  async function handleLogin() {
    if (!selectedEmployee || pin.length !== 4) return
    setLoading(true)
    setError('')
    try {
      const { session, employee } = await openPosSession(selectedEmployee.id, pin)
      onSessionOpened(session as PosSession, employee as Employee)
    } catch (err: any) {
      setError(err.message ?? 'Error al iniciar sesión')
      setPin('')
    } finally {
      setLoading(false)
    }
  }

  const KEYS = [
    ['1', '2', '3'],
    ['4', '5', '6'],
    ['7', '8', '9'],
    ['C', '0', '⌫'],
  ]

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-8">
      {/* Logo */}
      <div className="text-center">
        <div className="w-14 h-14 rounded-sm bg-primary flex items-center justify-center mx-auto mb-3">
          <span className="text-primary-foreground font-bold text-2xl">K</span>
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Punto de Venta</h1>
        <p className="text-sm text-muted-foreground mt-1">Selecciona tu perfil e ingresa tu PIN</p>
      </div>

      {/* Selector de empleado */}
      {!selectedEmployee ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full max-w-sm">
          {employees.map((emp) => (
            <button
              key={emp.id}
              onClick={() => setSelectedEmployee(emp)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border border-border bg-card hover:border-primary/40 hover:bg-primary/5 transition-colors"
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center text-white font-bold text-lg"
                style={{ backgroundColor: emp.color ?? '#6366f1' }}
              >
                {emp.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
              </div>
              <p className="text-xs font-medium text-foreground text-center leading-tight">
                {emp.full_name.split(' ')[0]}
              </p>
            </button>
          ))}
        </div>
      ) : (
        <div className="w-full max-w-xs space-y-5">
          {/* Empleado seleccionado */}
          <div className="flex items-center gap-3 p-3 rounded-xl border border-border bg-card">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0"
              style={{ backgroundColor: selectedEmployee.color ?? '#6366f1' }}
            >
              {selectedEmployee.full_name.split(' ').map((n) => n[0]).slice(0, 2).join('').toUpperCase()}
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">{selectedEmployee.full_name}</p>
              <p className="text-xs text-muted-foreground capitalize">{selectedEmployee.role}</p>
            </div>
            <button
              onClick={() => { setSelectedEmployee(null); setPin(''); setError('') }}
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Cambiar
            </button>
          </div>

          {/* Display PIN */}
          <div className="flex justify-center gap-3">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className={`w-12 h-12 rounded-xl border-2 flex items-center justify-center transition-all ${
                  i < pin.length
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-card'
                }`}
              >
                {i < pin.length && (
                  <div className="w-3 h-3 rounded-full bg-primary" />
                )}
              </div>
            ))}
          </div>

          {/* Error */}
          {error && (
            <p className="text-xs text-destructive text-center bg-destructive/10 border border-destructive/20 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          {/* Teclado numérico */}
          <div className="grid grid-cols-3 gap-2">
            {KEYS.flat().map((key) => (
              <button
                key={key}
                onClick={() => {
                  if (key === '⌫') handleDelete()
                  else if (key === 'C') handleClear()
                  else handleDigit(key)
                }}
                disabled={loading}
                className={`h-14 rounded-xl border text-lg font-medium transition-all active:scale-95 ${
                  key === 'C'
                    ? 'border-border text-muted-foreground hover:text-foreground hover:bg-secondary'
                    : key === '⌫'
                    ? 'border-border text-muted-foreground hover:text-foreground hover:bg-secondary'
                    : 'border-border bg-card text-foreground hover:bg-secondary hover:border-primary/30'
                }`}
              >
                {key === '⌫' ? <Delete size={18} className="mx-auto" /> : key}
              </button>
            ))}
          </div>

          {/* Botón entrar */}
          <button
            onClick={handleLogin}
            disabled={pin.length !== 4 || loading}
            className={`w-full h-12 rounded-xl font-semibold text-sm transition-all ${
              pin.length === 4 && !loading
                ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                : 'bg-secondary text-muted-foreground cursor-not-allowed'
            }`}
          >
            {loading ? 'Verificando...' : 'Entrar al POS'}
          </button>
        </div>
      )}
    </div>
  )
}