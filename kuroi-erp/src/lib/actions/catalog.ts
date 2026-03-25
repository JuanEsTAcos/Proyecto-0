// src/lib/actions/catalog.ts
'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

// ── Obtener business_id del usuario logueado ──────────────────
async function getBusinessId() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')

  const { data: employee } = await supabase
    .from('employees')
    .select('business_id')
    .eq('auth_user_id', user.id)
    .single()

  // Si no tiene empleado aún, busca si es dueño de algún negocio
  if (!employee) {
    const { data: business } = await supabase
      .from('businesses')
      .select('id')
      .limit(1)
      .single()
    if (!business) throw new Error('No se encontró negocio')
    return business.id
  }

  return employee.business_id
}

// ── Categorías ────────────────────────────────────────────────
export async function getCategories(type?: 'service' | 'product' | 'both') {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  let query = supabase
    .from('categories')
    .select('*')
    .eq('business_id', businessId)
    .order('name')

  if (type) {
    query = query.or(`type.eq.${type},type.eq.both`)
  }

  const { data, error } = await query
  if (error) throw error
  return data
}

export async function createCategory(input: {
  name: string
  type: 'service' | 'product' | 'both'
  color?: string
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('categories')
    .insert({ ...input, business_id: businessId })
    .select()
    .single()

  if (error) throw error
  revalidatePath('/dashboard/services')
  revalidatePath('/dashboard/products')
  return data
}

export async function deleteCategory(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)

  if (error) throw error
  revalidatePath('/dashboard/services')
  revalidatePath('/dashboard/products')
}

// ── Servicios ─────────────────────────────────────────────────
export async function getServices() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('services')
    .select('*, categories(*)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function createService(input: {
  name: string
  description?: string
  category_id?: string
  duration_min: number
  price: number
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('services')
    .insert({ ...input, business_id: businessId })
    .select('*, categories(*)')
    .single()

  if (error) throw error
  revalidatePath('/dashboard/services')
  return data
}

export async function deleteService(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('services')
    .delete()
    .eq('id', id)

  if (error) throw error
  revalidatePath('/dashboard/services')
}

// ── Productos ─────────────────────────────────────────────────
export async function getProducts() {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('products')
    .select('*, categories(*)')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return data
}

export async function createProduct(input: {
  name: string
  description?: string
  category_id?: string
  sku?: string
  price: number
  cost: number
  stock: number
  stock_min: number
}) {
  const supabase = await createClient()
  const businessId = await getBusinessId()

  const { data, error } = await supabase
    .from('products')
    .insert({ ...input, business_id: businessId })
    .select('*, categories(*)')
    .single()

  if (error) throw error
  revalidatePath('/dashboard/products')
  return data
}

export async function deleteProduct(id: string) {
  const supabase = await createClient()

  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', id)

  if (error) throw error
  revalidatePath('/dashboard/products')
}

// ── Update Servicio ───────────────────────────────────────────
export async function updateService(id: string, input: {
  name: string
  description?: string
  category_id?: string
  duration_min: number
  price: number
}) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('services')
    .update(input)
    .eq('id', id)
    .select('*, categories(*)')
    .single()

  if (error) throw error
  revalidatePath('/dashboard/services')
  return data
}

// ── Update Producto ───────────────────────────────────────────
export async function updateProduct(id: string, input: {
  name: string
  description?: string
  category_id?: string
  sku?: string
  price: number
  cost: number
  stock: number
  stock_min: number
}) {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('products')
    .update(input)
    .eq('id', id)
    .select('*, categories(*)')
    .single()

  if (error) throw error
  revalidatePath('/dashboard/products')
  return data
}