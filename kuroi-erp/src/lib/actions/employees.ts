// src/lib/actions/employees.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

async function getBusinessId() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  const { data: employee } = await supabase
    .from('employees')
    .select('business_id')
    .eq('auth_user_id', user.id)
    .single()

  if (employee) return employee.business_id

  const { data: business } = await supabase
    .from('businesses')
    .select('id')
    .limit(1)
    .single()

  if (!business) throw new Error('No se encontró negocio')
  return business.id
}

export async function getEmployees() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function createEmployee(input: {
  full_name: string
  email?: string
  phone?: string
  role: string
  compensation_type: string
  salary_amount?: number
  commission_pct?: number
  rent_amount?: number
  rent_frequency?: string
  color?: string
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('employees')
    .insert({ ...input, business_id: businessId })
    .select()
    .single()

  if (error) throw error
  revalidatePath('/dashboard/employees')
  return data
}

export async function updateEmployee(id: string, input: {
  full_name: string
  email?: string
  phone?: string
  role: string
  compensation_type: string
  salary_amount?: number
  commission_pct?: number
  rent_amount?: number
  rent_frequency?: string
  color?: string
  is_active?: boolean
  pos_pin?: string
}) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('employees')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  revalidatePath('/dashboard/employees')
  return data
}

export async function deleteEmployee(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('employees')
    .delete()
    .eq('id', id)

  if (error) throw error
  revalidatePath('/dashboard/employees')
}

