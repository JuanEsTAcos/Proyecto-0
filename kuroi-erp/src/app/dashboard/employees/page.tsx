// src/app/dashboard/employees/page.tsx
import { getEmployees } from '@/lib/actions/employees'
import { EmployeesClient } from './employees-client'

export default async function EmployeesPage() {
  const employees = await getEmployees()
  return <EmployeesClient initialEmployees={employees} />
}