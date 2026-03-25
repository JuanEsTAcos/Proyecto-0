// src/app/dashboard/payroll/page.tsx
import { getPayrollData, getPayrollHistory } from '@/lib/actions/payroll'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { PayrollClient } from './payroll-client'

export default async function PayrollPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: employee } = await supabase
    .from('employees')
    .select('role')
    .eq('auth_user_id', user.id)
    .single()

  if (!employee || !['owner', 'admin'].includes(employee.role)) {
    redirect('/dashboard')
  }

  const [payroll, history] = await Promise.all([
    getPayrollData('monthly'),
    getPayrollHistory(),
  ])

  return <PayrollClient initialPayroll={payroll} initialHistory={history} />
}