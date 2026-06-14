import { supabase } from '../supabaseClient'

export interface Employee {
  id: string
  full_name: string | null
  designation: string | null
  phone: string | null
  salary: number | null
  status: 'active' | 'inactive' | string
  created_at: string
}

export interface EmployeeSalaryPayment {
  id: string
  employee_id: string | null
  amount: number | null
  paid_at: string
  month: string | null
  year: number | null
  slip_url: string | null
}

export interface UserProfile {
  id: string
  full_name: string | null
  role: string | null
  created_at: string
}

export type CreateEmployeeInput = Partial<Omit<Employee, 'id' | 'created_at'>>
export type UpdateEmployeeInput = Partial<Omit<Employee, 'id' | 'created_at'>>

/**
 * Service for the HR & Payroll Module (Employees, Salaries & User Profiles)
 */
export const HRService = {
  // --- Employees ---

  /**
   * Retrieves all employees.
   */
  async getEmployees() {
    const { data, error } = await supabase
      .from('employees')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to retrieve employees: ${error.message}`)
    }
    return data as Employee[]
  },

  /**
   * Retrieves a single employee by id.
   */
  async getEmployeeById(id: string) {
    const { data, error } = await supabase
      .from('employees')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      throw new Error(`Failed to retrieve employee: ${error.message}`)
    }
    return data as Employee
  },

  /**
   * Creates a new employee.
   */
  async createEmployee(employee: CreateEmployeeInput) {
    const { data, error } = await supabase
      .from('employees')
      .insert(employee)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to create employee: ${error.message}`)
    }
    return data as Employee
  },

  /**
   * Updates an existing employee record by id.
   */
  async updateEmployee(id: string, updates: UpdateEmployeeInput) {
    const { data, error } = await supabase
      .from('employees')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to update employee: ${error.message}`)
    }
    return data as Employee
  },

  /**
   * Deactivates an employee record by setting status to inactive.
   */
  async deactivateEmployee(id: string) {
    const { error } = await supabase
      .from('employees')
      .update({ status: 'inactive' })
      .eq('id', id)

    if (error) {
      throw new Error(`Failed to deactivate employee: ${error.message}`)
    }
    return true
  },

  // --- Employee Salary Payments ---

  /**
   * Retrieves all salary payments registered for a specific employee.
   */
  async getEmployeeSalaryPayments(employeeId: string) {
    const { data, error } = await supabase
      .from('salary_payments')
      .select('*')
      .eq('employee_id', employeeId)
      .order('paid_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to retrieve salary payments for employee ${employeeId}: ${error.message}`)
    }
    return data as EmployeeSalaryPayment[]
  },

  /**
   * Records a new salary payment.
   */
  async recordSalaryPayment(payment: Partial<Omit<EmployeeSalaryPayment, 'id' | 'paid_at'>>) {
    const { data, error } = await supabase
      .from('salary_payments')
      .insert(payment)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to record salary payment: ${error.message}`)
    }
    return data as EmployeeSalaryPayment
  }
,

  // --- Profiles ---

  /**
   * Retrieves user profile from the database.
   */
  async getProfile(userId: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (error) {
      throw error // Let caller handle PGRST116 (No rows found) or other errors
    }
    return data as UserProfile
  },

  /**
   * Creates a user profile.
   */
  async createProfile(userId: string, role: string, fullName?: string) {
    const { data, error } = await supabase
      .from('profiles')
      .insert({ id: userId, role, full_name: fullName || null })
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to create user profile: ${error.message}`)
    }
    return data as UserProfile
  }
}
