// src/app/dashboard/sessions/page.tsx
import { getAllSessions } from '@/lib/actions/pos'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { SessionsClient } from './sessions-client'

export default async function SessionsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Solo owner/admin puede ver sesiones
  const { data: employee } = await supabase
    .from('employees')
    .select('role')
    .eq('auth_user_id', user.id)
    .single()

  if (!employee || !['owner', 'admin'].includes(employee.role)) {
    redirect('/dashboard')
  }

  const sessions = await getAllSessions()
  return <SessionsClient sessions={sessions} />
}