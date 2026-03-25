// src/lib/actions/customers.ts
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

export async function getCustomers() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function createCustomer(input: {
  full_name: string
  email?: string
  phone?: string
  birthdate?: string
  notes?: string
  tags?: string[]
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('customers')
    .insert({ ...input, business_id: businessId })
    .select()
    .single()

  if (error) throw error
  revalidatePath('/dashboard/customers')
  return data
}

export async function updateCustomer(id: string, input: {
  full_name: string
  email?: string
  phone?: string
  birthdate?: string
  notes?: string
  tags?: string[]
}) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('customers')
    .update(input)
    .eq('id', id)
    .select()
    .single()

  if (error) throw error
  revalidatePath('/dashboard/customers')
  return data
}

export async function deleteCustomer(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('customers')
    .delete()
    .eq('id', id)

  if (error) throw error
  revalidatePath('/dashboard/customers')
}

export async function getCustomerProfile(customerId: string) {
  const supabase = await createClient()

  const { data: customer, error } = await supabase
    .from('customers')
    .select('*')
    .eq('id', customerId)
    .single()

  if (error) throw error

  const { data: appointments } = await supabase
    .from('appointments')
    .select('*, services(*), employees(*)')
    .eq('customer_id', customerId)
    .order('starts_at', { ascending: false })
    .limit(20)

  return {
    customer,
    appointments: appointments ?? [],
  }
}