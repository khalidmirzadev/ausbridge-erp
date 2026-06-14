import { supabase } from '../supabaseClient'

export interface FeePayment {
  id: string
  student_id: string | null
  amount: number | null
  month: string | null
  year: number | null
  paid_at: string
  receipt_url: string | null
}

export interface SalaryPayment {
  id: string
  employee_id: string | null
  amount: number | null
  paid_at: string
  month: string | null
  year: number | null
  slip_url: string | null
}

export interface Expense {
  id: string
  title: string | null
  category: string | null
  amount: number | null
  expense_date: string | null
  receipt_url: string | null
  created_at: string
}

export type CreateFeePaymentInput = Partial<Omit<FeePayment, 'id' | 'paid_at'>>
export type CreateSalaryPaymentInput = Partial<Omit<SalaryPayment, 'id' | 'paid_at'>>
export type CreateExpenseInput = Partial<Omit<Expense, 'id' | 'created_at'>>
export type UpdateExpenseInput = Partial<Omit<Expense, 'id' | 'created_at'>>

/**
 * Service for the Finances Module (Income, Expenses & Financial Analytics)
 */
export const FinanceService = {
  // --- Fee Payments (Income) ---

  async getFeePayments() {
    const { data, error } = await supabase
      .from('fee_payments')
      .select('*')
      .order('paid_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to retrieve fee payments: ${error.message}`)
    }
    return data as FeePayment[]
  },

  async createFeePayment(payment: CreateFeePaymentInput) {
    const { data, error } = await supabase
      .from('fee_payments')
      .insert(payment)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to record fee payment: ${error.message}`)
    }
    return data as FeePayment
  },

  async deleteFeePayment(id: string) {
    const { error } = await supabase
      .from('fee_payments')
      .delete()
      .eq('id', id)

    if (error) {
      throw new Error(`Failed to delete fee payment: ${error.message}`)
    }
    return true
  },

  async getTotalFeesCollected(month: string | number, year: number) {
    const { data, error } = await supabase
      .from('fee_payments')
      .select('amount')
      .eq('month', String(month))
      .eq('year', year)

    if (error) {
      throw new Error(`Failed to calculate total fees collected: ${error.message}`)
    }

    return data.reduce((sum, p) => sum + (p.amount || 0), 0)
  },

  async getPendingFees(month: string | number, year: number) {
    // 1. Fetch active students
    const { data: students, error: studentError } = await supabase
      .from('students')
      .select('id, monthly_fee, discount')
      .eq('status', 'active')

    if (studentError) {
      throw new Error(`Failed to fetch active students for pending fee calculation: ${studentError.message}`)
    }

    // 2. Fetch payments recorded for this month/year
    const { data: payments, error: paymentError } = await supabase
      .from('fee_payments')
      .select('student_id')
      .eq('month', String(month))
      .eq('year', year)

    if (paymentError) {
      throw new Error(`Failed to fetch fee payments: ${paymentError.message}`)
    }

    // 3. Keep track of students who have paid
    const paidStudentIds = new Set(
      payments
        .map((p) => p.student_id)
        .filter((id): id is string => id !== null)
    )

    // 4. Sum up expected net fee of students who haven't paid
    let totalPending = 0
    for (const student of students) {
      if (!paidStudentIds.has(student.id)) {
        const netFee = (student.monthly_fee || 0) - (student.discount || 0)
        totalPending += Math.max(0, netFee)
      }
    }

    return totalPending
  },

  // --- Salary Payments (Expense) ---

  async getSalaryPayments() {
    const { data, error } = await supabase
      .from('salary_payments')
      .select('*')
      .order('paid_at', { ascending: false })

    if (error) {
      throw new Error(`Failed to retrieve salary payments: ${error.message}`)
    }
    return data as SalaryPayment[]
  },

  async createSalaryPayment(payment: CreateSalaryPaymentInput) {
    const { data, error } = await supabase
      .from('salary_payments')
      .insert(payment)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to record salary payment: ${error.message}`)
    }
    return data as SalaryPayment
  },

  async deleteSalaryPayment(id: string) {
    const { error } = await supabase
      .from('salary_payments')
      .delete()
      .eq('id', id)

    if (error) {
      throw new Error(`Failed to delete salary payment: ${error.message}`)
    }
    return true
  },

  async getTotalSalaryPaid(month: string | number, year: number) {
    const { data, error } = await supabase
      .from('salary_payments')
      .select('amount')
      .eq('month', String(month))
      .eq('year', year)

    if (error) {
      throw new Error(`Failed to calculate total salary paid: ${error.message}`)
    }

    return data.reduce((sum, p) => sum + (p.amount || 0), 0)
  },

  // --- General Expenses ---

  async getExpenses() {
    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .order('expense_date', { ascending: false })

    if (error) {
      throw new Error(`Failed to retrieve expenses: ${error.message}`)
    }
    return data as Expense[]
  },

  async getExpenseById(id: string) {
    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('id', id)
      .single()

    if (error) {
      throw new Error(`Failed to retrieve expense: ${error.message}`)
    }
    return data as Expense
  },

  async createExpense(expense: CreateExpenseInput) {
    const { data, error } = await supabase
      .from('expenses')
      .insert(expense)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to record expense: ${error.message}`)
    }
    return data as Expense
  },

  async updateExpense(id: string, updates: UpdateExpenseInput) {
    const { data, error } = await supabase
      .from('expenses')
      .update(updates)
      .eq('id', id)
      .select()
      .single()

    if (error) {
      throw new Error(`Failed to update expense: ${error.message}`)
    }
    return data as Expense
  },

  async deleteExpense(id: string) {
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', id)

    if (error) {
      throw new Error(`Failed to delete expense: ${error.message}`)
    }
    return true
  },

  async getTotalExpenses(month: string | number, year: number) {
    let numericMonth: number
    
    if (typeof month === 'number') {
      numericMonth = month
    } else {
      const parsed = parseInt(month, 10)
      if (!isNaN(parsed)) {
        numericMonth = parsed
      } else {
        const monthNames = [
          'january', 'february', 'march', 'april', 'may', 'june',
          'july', 'august', 'september', 'october', 'november', 'december'
        ]
        const index = monthNames.indexOf(month.toLowerCase())
        if (index !== -1) {
          numericMonth = index + 1
        } else {
          throw new Error(`Invalid month value provided: ${month}`)
        }
      }
    }

    if (numericMonth < 1 || numericMonth > 12) {
      throw new Error(`Month must be between 1 and 12 (received: ${numericMonth})`)
    }

    const formattedMonth = String(numericMonth).padStart(2, '0')
    const startDate = `${year}-${formattedMonth}-01`

    let nextMonth = numericMonth + 1
    let nextYear = year
    if (nextMonth > 12) {
      nextMonth = 1
      nextYear += 1
    }
    const formattedNextMonth = String(nextMonth).padStart(2, '0')
    const endDate = `${nextYear}-${formattedNextMonth}-01`

    const { data, error } = await supabase
      .from('expenses')
      .select('amount')
      .gte('expense_date', startDate)
      .lt('expense_date', endDate)

    if (error) {
      throw new Error(`Failed to calculate total expenses: ${error.message}`)
    }

    return data.reduce((sum, item) => sum + (item.amount || 0), 0)
  },

  // --- Financial Summary Aggregations ---

  /**
   * Generates a monthly financial statement.
   */
  async getFinancialSummary(month: string | number, year: number) {
    const [income, salaries, generalExpenses] = await Promise.all([
      this.getTotalFeesCollected(month, year),
      this.getTotalSalaryPaid(month, year),
      this.getTotalExpenses(month, year)
    ])

    const totalOutflow = salaries + generalExpenses
    const netBalance = income - totalOutflow

    return {
      income,
      expenses: {
        salaries,
        generalExpenses,
        total: totalOutflow
      },
      netBalance
    }
  }
}
