// src/components/app/header.tsx
'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { LogOut, Bell } from 'lucide-react'
import type { User } from '@supabase/supabase-js'

export function Header({ user }: { user: User }) {
  const router = useRouter()

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  // Iniciales del avatar
  const initials = user.email
    ? user.email.slice(0, 2).toUpperCase()
    : 'US'

  return (
    <header className="flex items-center justify-between px-6 py-3 border-b border-border bg-card shrink-0">
      {/* Lado izquierdo — breadcrumb futuro */}
      <div className="flex items-center gap-2">
        <div className="w-1 h-5 rounded-full bg-primary" />
        <p className="text-sm font-medium text-foreground">Dashboard</p>
      </div>

      {/* Lado derecho */}
      <div className="flex items-center gap-3">
        {/* Notificaciones (placeholder) */}
        <Button
          variant="ghost"
          size="icon"
          className="w-8 h-8 text-muted-foreground hover:text-foreground"
        >
          <Bell size={15} />
        </Button>

        {/* Avatar */}
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-primary/20 border border-primary/30 flex items-center justify-center">
            <span className="text-[10px] font-semibold text-primary">
              {initials}
            </span>
          </div>
          <span className="text-xs text-muted-foreground hidden sm:block">
            {user.email}
          </span>
        </div>

        {/* Logout */}
        <Button
          variant="ghost"
          size="icon"
          onClick={handleLogout}
          className="w-8 h-8 text-muted-foreground hover:text-destructive transition-colors"
          title="Cerrar sesión"
        >
          <LogOut size={15} />
        </Button>
      </div>
    </header>
  )
}