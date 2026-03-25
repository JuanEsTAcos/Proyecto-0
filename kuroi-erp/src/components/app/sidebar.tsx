// src/components/app/sidebar.tsx
'use client'
import { Banknote } from 'lucide-react'
import { History } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  CalendarDays,
  Users,
  UserCog,
  Scissors,
  Package,
  BarChart3,
  Settings,
} from 'lucide-react'
import { ShoppingCart } from 'lucide-react'
const navItems = [
  { href: '/dashboard',            icon: BarChart3,     label: 'Resumen'    },
  { href: '/dashboard/appointments', icon: CalendarDays, label: 'Citas'      },
  { href: '/dashboard/customers',  icon: Users,         label: 'Clientes'   },
  { href: '/dashboard/employees',  icon: UserCog,       label: 'Empleados'  },
  { href: '/dashboard/services',   icon: Scissors,      label: 'Servicios'  },
  { href: '/dashboard/products',   icon: Package,       label: 'Productos'  },
  { href: '/dashboard/pos', icon: ShoppingCart, label: 'POS' },
  { href: '/dashboard/sessions', icon: History, label: 'Sesiones' },
  { href: '/dashboard/payroll', icon: Banknote, label: 'Nómina' },
]

const bottomItems = [
  { href: '/dashboard/settings',   icon: Settings,      label: 'Ajustes'    },
]

export function Sidebar() {
  const pathname = usePathname()

  function isActive(href: string) {
    if (href === '/dashboard') return pathname === '/dashboard'
    return pathname.startsWith(href)
  }

  return (
    <aside className="w-60 flex flex-col border-r border-border bg-card shrink-0">
      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-5 border-b border-border">
        <div className="flex items-center justify-center w-8 h-8 rounded-sm bg-primary shrink-0">
          <span className="text-primary-foreground font-bold text-sm">K</span>
        </div>
        <div>
          <p className="text-sm font-semibold tracking-tight text-foreground">Kuroi ERP</p>
          <p className="text-xs text-muted-foreground">黒い鳥居</p>
        </div>
      </div>

      {/* Nav principal */}
      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        <p className="text-[10px] uppercase tracking-widest text-muted-foreground px-2 pb-2">
          Principal
        </p>
        {navItems.map((item) => {
          const Icon = item.icon
          const active = isActive(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`
                flex items-center gap-3 px-2 py-2 rounded-md text-sm transition-colors
                ${active
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                }
              `}
            >
              <Icon
                size={16}
                className={active ? 'text-primary' : 'text-muted-foreground'}
              />
              {item.label}
              {active && (
                <div className="ml-auto w-1 h-4 rounded-full bg-primary" />
              )}
            </Link>
          )
        })}
      </nav>

      {/* Nav inferior */}
      <div className="px-3 py-4 border-t border-border space-y-0.5">
        {bottomItems.map((item) => {
          const Icon = item.icon
          const active = isActive(item.href)
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`
                flex items-center gap-3 px-2 py-2 rounded-md text-sm transition-colors
                ${active
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
                }
              `}
            >
              <Icon size={16} />
              {item.label}
            </Link>
          )
        })}
      </div>
    </aside>
  )
}