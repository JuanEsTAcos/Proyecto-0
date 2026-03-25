// src/components/app/data-table.tsx
'use client'

import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table'
import { useState, useRef, useEffect } from 'react'
import { Input } from '@/components/ui/input'
import { Search, X, ChevronDown } from 'lucide-react'

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[]
  data: TData[]
  searchKey?: string
  searchPlaceholder?: string
  filters?: { label: string; value: string; color?: string }[]
  onFilterChange?: (value: string) => void
  activeFilter?: string
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  searchPlaceholder = 'Buscar...',
  filters = [],
  onFilterChange,
  activeFilter = '',
}: DataTableProps<TData, TValue>) {
  const [globalFilter, setGlobalFilter] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterSearch, setFilterSearch] = useState('')
  const filterRef = useRef<HTMLDivElement>(null)

  const activeLabel = filters.find((f) => f.value === activeFilter)?.label ?? 'Todas'
  const activeColor = filters.find((f) => f.value === activeFilter)?.color

  const filteredOptions = filters.filter((f) =>
    f.label.toLowerCase().includes(filterSearch.toLowerCase())
  )

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false)
        setFilterSearch('')
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
  })

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {/* Búsqueda */}
        {searchKey && (
          <div className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              placeholder={searchPlaceholder}
              value={globalFilter}
              onChange={(e) => setGlobalFilter(e.target.value)}
              className="pl-9 bg-card border-border text-sm h-9"
            />
            {globalFilter && (
              <button
                onClick={() => setGlobalFilter('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X size={13} />
              </button>
            )}
          </div>
        )}

        {/* Filtro por categoría */}
        {filters.length > 0 && (
          <div ref={filterRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setFilterOpen((o) => !o)}
              className="flex items-center gap-2 px-3 h-9 rounded-md border border-border bg-card text-sm hover:bg-secondary transition-colors min-w-[160px] justify-between"
            >
              <span className="flex items-center gap-2">
                {activeColor && (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: activeColor }}
                  />
                )}
                <span className="text-foreground">{activeLabel}</span>
              </span>
              <ChevronDown
                size={13}
                className={`text-muted-foreground transition-transform ${filterOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {filterOpen && (
              <div
                className="absolute right-0 top-[calc(100%+4px)] w-52 rounded-md border border-border shadow-xl overflow-hidden"
                style={{ backgroundColor: 'hsl(0,0%,9%)', zIndex: 9999 }}
              >
                {/* Mini búsqueda */}
                <div className="p-2 border-b border-border">
                  <div className="relative">
                    <Search size={12} className="absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <input
                      autoFocus
                      value={filterSearch}
                      onChange={(e) => setFilterSearch(e.target.value)}
                      placeholder="Buscar categoría..."
                      className="w-full pl-7 pr-2 py-1.5 text-xs rounded bg-white/5 border border-border text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50"
                    />
                  </div>
                </div>

                {/* Opciones con scroll */}
                <div className="overflow-y-auto max-h-[160px]">
                  <button
                    type="button"
                    onClick={() => { onFilterChange?.(''); setFilterOpen(false); setFilterSearch('') }}
                    className={`w-full text-left px-3 py-2 text-sm transition-colors hover:bg-white/5 ${
                      activeFilter === '' ? 'text-primary font-medium' : 'text-foreground'
                    }`}
                  >
                    Todas las categorías
                  </button>

                  {filteredOptions.length === 0 && (
                    <p className="px-3 py-3 text-xs text-muted-foreground text-center">
                      Sin resultados
                    </p>
                  )}

                  {filteredOptions.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => {
                        onFilterChange?.(f.value)
                        setFilterOpen(false)
                        setFilterSearch('')
                      }}
                      className={`w-full text-left px-3 py-2 text-sm transition-colors hover:bg-white/5 flex items-center gap-2 ${
                        activeFilter === f.value ? 'text-primary font-medium' : 'text-foreground'
                      }`}
                    >
                      {f.color && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: f.color }}
                        />
                      )}
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabla */}
      <div className="rounded-lg border border-border overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b border-border bg-secondary/50">
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className="text-left px-4 py-3 text-xs uppercase tracking-widest text-muted-foreground font-medium"
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-border last:border-0 hover:bg-secondary/30 transition-colors"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 text-foreground">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-12 text-center text-muted-foreground text-sm"
                >
                  Sin registros
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-muted-foreground text-right">
        {table.getRowModel().rows.length} registro(s)
      </p>
    </div>
  )
}