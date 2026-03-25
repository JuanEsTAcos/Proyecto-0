// src/lib/types.ts
export type Category = {
  id: string
  business_id: string
  name: string
  type: 'service' | 'product' | 'both'
  color: string
  created_at: string
}

export type Service = {
  id: string
  business_id: string
  category_id: string | null
  name: string
  description: string | null
  duration_min: number
  price: number
  is_active: boolean
  created_at: string
  categories?: Category | null
}

export type Product = {
  id: string
  business_id: string
  category_id: string | null
  name: string
  description: string | null
  sku: string | null
  price: number
  cost: number
  stock: number
  stock_min: number
  is_active: boolean
  created_at: string
  categories?: Category | null
}

export type Customer = {
  id: string
  business_id: string
  full_name: string
  email: string | null
  phone: string | null
  birthdate: string | null
  notes: string | null
  tags: string[]
  visit_count: number
  points: number        // ← agrega esto
  points_redeemed: number
  last_visit_at: string | null
  created_at: string
  updated_at: string
}

export type Appointment = {
  id: string
  business_id: string
  customer_id: string
  employee_id: string
  service_id: string
  starts_at: string
  ends_at: string
  status: 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show'
  price: number
  discount: number
  tip: number
  total: number
  payment_method: string | null
  notes: string | null
  created_at: string
  services?: { name: string; duration_min: number } | null
  employees?: { full_name: string } | null
}

// Agrega al final de src/lib/types.ts
export type Employee = {
  id: string
  business_id: string
  auth_user_id: string | null
  full_name: string
  email: string | null
  phone: string | null
  role: 'owner' | 'admin' | 'barber' | 'staff'
  compensation_type: 'salary' | 'commission' | 'rent' | 'mixed'
  salary_amount: number
  commission_pct: number
  rent_amount: number
  rent_frequency: 'daily' | 'weekly' | 'monthly' | null
  is_active: boolean
  color: string
  pos_pin: string | null
  avatar_url: string | null
  created_at: string
  updated_at: string
}

// Agrega al final de src/lib/types.ts
export type AppointmentFull = {
  id: string
  business_id: string
  customer_id: string
  employee_id: string
  service_id: string
  starts_at: string
  ends_at: string
  status: 'scheduled' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show'
  price: number
  discount: number
  tip: number
  total: number
  payment_method: string | null
  notes: string | null
  created_at: string
  customers: { id: string; full_name: string; phone: string | null } | null
  employees: { id: string; full_name: string; color: string } | null
  services: { id: string; name: string; duration_min: number } | null
}

// Agrega al final de src/lib/types.ts

export type PaymentMethod = {
  id: string
  business_id: string
  name: string
  type: 'cash' | 'card' | 'transfer' | 'nequi' | 'daviplata' | 'other'
  is_active: boolean
  icon: string
  created_at: string
}

export type PosOrderItem = {
  id: string
  order_id: string
  item_type: 'service' | 'product'
  service_id: string | null
  product_id: string | null
  employee_id: string | null
  name: string
  quantity: number
  unit_price: number
  discount: number
  subtotal: number
}

export type PosOrder = {
  id: string
  business_id: string
  order_number: number
  customer_id: string | null
  employee_id: string
  status: 'open' | 'completed' | 'cancelled' | 'refunded'
  subtotal: number
  discount: number
  tip: number
  total: number
  notes: string | null
  source: 'pos' | 'walk_in' | 'online'
  created_at: string
  completed_at: string | null
  items?: PosOrderItem[]
  customer?: Customer | null
}

export type PointsTransaction = {
  id: string
  business_id: string
  customer_id: string
  order_id: string | null
  type: 'earned' | 'redeemed' | 'adjusted' | 'bonus' | 'promotion' | 'referral' | 'social'
  points: number
  description: string
  balance_after: number
  created_at: string
}

export type PointsPromotion = {
  id: string
  business_id: string
  name: string
  description: string | null
  type: 'social' | 'referral' | 'birthday' | 'manual' | 'event'
  points_amount: number
  is_active: boolean
  valid_from: string | null
  valid_until: string | null
  max_uses: number | null
  uses_count: number
  created_at: string
}

export type PosSession = {
  id: string
  business_id: string
  employee_id: string
  opened_at: string
  closed_at: string | null
  status: 'open' | 'closed'
  total_orders: number
  total_revenue: number
  opening_notes: string | null
  closing_notes: string | null
  employee?: Employee
}