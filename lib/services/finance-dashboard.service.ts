import { supabase } from '../supabaseClient'
import { FinanceService } from './finance.service'

export interface PendingStudentDetail {
  studentId: string
  admissionNo: string | null
  fullName: string | null
  netFee: number
  amountPaid: number
  pendingAmount: number
}

export interface PendingFeesSummary {
  totalPendingAmount: number
  pendingStudents: PendingStudentDetail[]
}

export interface MonthlyBreakdownSummary {
  fees: number
  salaries: number
  expenses: number
  profit: number
}

/**
 * Service for calculating Finance Dashboard metrics and aggregates.
 */
export const FinanceDashboardService = {
  /**
   * Calculates the total fees collected (all-time).
   */
  async getTotalFeesCollectedAllTime(): Promise<number> {
    const { data, error } = await supabase
      .from('fee_payments')
      .select('amount')

    if (error) {
      throw new Error(`Failed to calculate all-time fees collected: ${error.message}`)
    }

    return data.reduce((sum, item) => sum + (item.amount || 0), 0)
  },

  /**
   * Calculates the total salary paid (all-time).
   */
  async getTotalSalaryPaidAllTime(): Promise<number> {
    const { data, error } = await supabase
      .from('salary_payments')
      .select('amount')

    if (error) {
      throw new Error(`Failed to calculate all-time salary paid: ${error.message}`)
    }

    return data.reduce((sum, item) => sum + (item.amount || 0), 0)
  },

  /**
   * Calculates the total expenses recorded (all-time).
   */
  async getTotalExpensesAllTime(): Promise<number> {
    const { data, error } = await supabase
      .from('expenses')
      .select('amount')

    if (error) {
      throw new Error(`Failed to calculate all-time expenses: ${error.message}`)
    }

    return data.reduce((sum, item) => sum + (item.amount || 0), 0)
  },

  /**
   * Calculates the net profit (all-time).
   * Formula: (Total Fees Collected - Total Salary Paid - Total Expenses)
   */
  async getNetProfitAllTime(): Promise<number> {
    const [fees, salaries, expenses] = await Promise.all([
      this.getTotalFeesCollectedAllTime(),
      this.getTotalSalaryPaidAllTime(),
      this.getTotalExpensesAllTime()
    ])

    return fees - salaries - expenses
  },

  /**
   * Calculates the financial breakdown for a given month and year.
   * Returns: fees, salaries, expenses, and profit.
   * @param month Month as a string (e.g. "June", "06") or number.
   * @param year Year as a number (e.g. 2026).
   */
  async getMonthlyBreakdown(month: string | number, year: number): Promise<MonthlyBreakdownSummary> {
    const [fees, salaries, expenses] = await Promise.all([
      FinanceService.getTotalFeesCollected(month, year),
      FinanceService.getTotalSalaryPaid(month, year),
      FinanceService.getTotalExpenses(month, year)
    ])

    const profit = fees - salaries - expenses

    return {
      fees,
      salaries,
      expenses,
      profit
    }
  },

  /**
   * Identifies students whose monthly fee is not fully paid for the specified month and year.
   * Compares the total paid amount by the student in the target month/year against their expected net fee (monthly_fee - discount).
   * Returns: total pending amount and detail list of students.
   * @param month Month as a string (e.g. "June", "06") or number.
   * @param year Year as a number.
   */
  async getPendingFees(month: string | number, year: number): Promise<PendingFeesSummary> {
    // 1. Fetch active students
    const { data: students, error: studentError } = await supabase
      .from('students')
      .select('id, admission_no, full_name, monthly_fee, discount')
      .eq('status', 'active')

    if (studentError) {
      throw new Error(`Failed to fetch active students for pending fee checks: ${studentError.message}`)
    }

    // 2. Fetch fee payments for this specific month/year
    const { data: payments, error: paymentError } = await supabase
      .from('fee_payments')
      .select('student_id, amount')
      .eq('month', String(month))
      .eq('year', year)

    if (paymentError) {
      throw new Error(`Failed to fetch fee payments for pending fee checks: ${paymentError.message}`)
    }

    // 3. Map total payments received per student for this month/year (supports partial payments)
    const paymentsMap = new Map<string, number>()
    for (const payment of payments) {
      if (payment.student_id) {
        const currentTotal = paymentsMap.get(payment.student_id) || 0
        paymentsMap.set(payment.student_id, currentTotal + (payment.amount || 0))
      }
    }

    // 4. Identify unpaid/underpaid students
    const pendingStudents: PendingStudentDetail[] = []
    let totalPendingAmount = 0

    for (const student of students) {
      const netFee = Math.max(0, (student.monthly_fee || 0) - (student.discount || 0))
      const amountPaid = paymentsMap.get(student.id) || 0

      if (amountPaid < netFee) {
        const pendingAmount = netFee - amountPaid
        totalPendingAmount += pendingAmount
        pendingStudents.push({
          studentId: student.id,
          admissionNo: student.admission_no,
          fullName: student.full_name,
          netFee,
          amountPaid,
          pendingAmount
        })
      }
    }

    return {
      totalPendingAmount,
      pendingStudents
    }
  }
}
