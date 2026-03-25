// src/app/dashboard/page.tsx
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { getDashboardStats, getDashboardFilterOptions } from '@/lib/actions/dashboard'
import { DashboardClient } from './dashboard-client'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [stats, filterOptions] = await Promise.all([
    getDashboardStats({ period: 'month', dataFilter: 'all' }),
    getDashboardFilterOptions(),
  ])

  return <DashboardClient initialStats={stats} filterOptions={filterOptions} />
}