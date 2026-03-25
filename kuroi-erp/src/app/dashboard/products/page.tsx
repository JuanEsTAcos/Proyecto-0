// src/app/dashboard/products/page.tsx
import { getProducts, getCategories } from '@/lib/actions/catalog'
import { ProductsClient } from './products-client'

export default async function ProductsPage() {
  const [products, categories] = await Promise.all([
    getProducts(),
    getCategories('product'),
  ])

  return <ProductsClient initialProducts={products} categories={categories} />
}