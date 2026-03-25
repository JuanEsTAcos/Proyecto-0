// src/app/dashboard/services/page.tsx
import { getServices, getCategories } from '@/lib/actions/catalog'
import { ServicesClient } from './services-client'

export default async function ServicesPage() {
  const [services, categories] = await Promise.all([
    getServices(),
    getCategories('service'),
  ])

  return <ServicesClient initialServices={services} categories={categories} />
}