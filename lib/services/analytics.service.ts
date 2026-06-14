import { supabase } from '../supabaseClient'

export interface FinancialSummary {
  total_income: number
  total_salary: number
  total_expenses: number
  net_profit: number
}

export interface CategoryBreakdown {
  [category: string]: number
}

export interface CollectionEfficiency {
  totalActiveStudents: number
  paidStudentsCount: number
  partiallyPaidCount: number
  unpaidCount: number
  pendingCount: number
  efficiencyRate: number // rounded percentage
}

export interface TrendItem {
  month: string
  year: number
  income: number
  expenses: number
  profit: number
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

/**
 * Helper to calculate start and end dates for date-range queries (e.g. expenses table)
 */
const getMonthDateRange = (month: string | number, year: number) => {
  let numericMonth: number
  if (typeof month === 'number') {
    numericMonth = month
  } else {
    const parsed = parseInt(month, 10)
    if (!isNaN(parsed)) {
      numericMonth = parsed
    } else {
      const index = MONTH_NAMES.findIndex(m => m.toLowerCase() === String(month).toLowerCase())
      if (index !== -1) {
        numericMonth = index + 1
      } else {
        throw new Error(`Invalid month: ${month}`)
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

  return { startDate, endDate }
}

/**
 * Service for computation of Owner intelligence KPIs, trends, and efficiencies.
 */
export const AnalyticsService = {
  /**
   * Computes the Monthly Financial Summary: Income (fees), Salaries, Operational Overheads, and Profits.
   */
  async getMonthlyFinancialSummary(month: string | number, year: number): Promise<FinancialSummary> {
    const stringMonth = typeof month === 'number' ? MONTH_NAMES[month - 1] : String(month)
    const { startDate, endDate } = getMonthDateRange(month, year)

    // Query fee payments, salary payments, and general expenses concurrently
    const [feesQuery, salariesQuery, expensesQuery] = await Promise.all([
      supabase
        .from('fee_payments')
        .select('amount')
        .eq('month', stringMonth)
        .eq('year', year),
      supabase
        .from('salary_payments')
        .select('amount')
        .eq('month', stringMonth)
        .eq('year', year),
      supabase
        .from('expenses')
        .select('amount')
        .gte('expense_date', startDate)
        .lt('expense_date', endDate)
    ])

    if (feesQuery.error) throw new Error(`Summary fees error: ${feesQuery.error.message}`)
    if (salariesQuery.error) throw new Error(`Summary salaries error: ${salariesQuery.error.message}`)
    if (expensesQuery.error) throw new Error(`Summary expenses error: ${expensesQuery.error.message}`)

    const total_income = feesQuery.data.reduce((sum, f) => sum + (f.amount || 0), 0)
    const total_salary = salariesQuery.data.reduce((sum, s) => sum + (s.amount || 0), 0)
    const total_expenses = expensesQuery.data.reduce((sum, e) => sum + (e.amount || 0), 0)
    const net_profit = total_income - total_salary - total_expenses

    return {
      total_income,
      total_salary,
      total_expenses,
      net_profit
    }
  },

  /**
   * Groups monthly expenses by category and returns totals per category.
   */
  async getExpenseBreakdown(month: string | number, year: number): Promise<CategoryBreakdown> {
    const { startDate, endDate } = getMonthDateRange(month, year)

    const { data, error } = await supabase
      .from('expenses')
      .select('category, amount')
      .gte('expense_date', startDate)
      .lt('expense_date', endDate)

    if (error) {
      throw new Error(`Expense breakdown fetch failed: ${error.message}`)
    }

    const breakdown: CategoryBreakdown = {}
    for (const item of data) {
      const category = item.category || 'Misc'
      const amount = item.amount || 0
      breakdown[category] = (breakdown[category] || 0) + amount
    }

    return breakdown
  },

  /**
   * Computes the Salary vs Income Ratio as a percentage.
   */
  async getSalaryToIncomeRatio(month: string | number, year: number): Promise<number> {
    const summary = await this.getMonthlyFinancialSummary(month, year)
    if (summary.total_income <= 0) return 0
    return Math.round((summary.total_salary / summary.total_income) * 100)
  },

  /**
   * Computes student fee collection efficiency counts and percentages.
   */
  async getFeeCollectionEfficiency(month: string | number, year: number): Promise<CollectionEfficiency> {
    const stringMonth = typeof month === 'number' ? MONTH_NAMES[month - 1] : String(month)

    // Query active students and fee payments for the billing period
    const [studentsQuery, paymentsQuery] = await Promise.all([
      supabase
        .from('students')
        .select('id, monthly_fee, discount')
        .eq('status', 'active'),
      supabase
        .from('fee_payments')
        .select('student_id, amount')
        .eq('month', stringMonth)
        .eq('year', year)
    ])

    if (studentsQuery.error) throw new Error(`Collection efficiency active students query failed: ${studentsQuery.error.message}`)
    if (paymentsQuery.error) throw new Error(`Collection efficiency payments query failed: ${paymentsQuery.error.message}`)

    const activeStudents = studentsQuery.data
    const payments = paymentsQuery.data

    // Group payments per student
    const paymentsMap = new Map<string, number>()
    for (const payment of payments) {
      if (payment.student_id) {
        const currentTotal = paymentsMap.get(payment.student_id) || 0
        paymentsMap.set(payment.student_id, currentTotal + (payment.amount || 0))
      }
    }

    let paidStudentsCount = 0
    let partiallyPaidCount = 0
    let unpaidCount = 0
    let fullyPaidCount = 0

    for (const student of activeStudents) {
      const netFee = Math.max(0, (student.monthly_fee || 0) - (student.discount || 0))
      const amountPaid = paymentsMap.get(student.id) || 0

      if (amountPaid >= netFee) {
        fullyPaidCount++
        if (netFee > 0) {
          paidStudentsCount++
        }
      } else if (amountPaid > 0) {
        partiallyPaidCount++
        paidStudentsCount++
      } else {
        if (netFee > 0) {
          unpaidCount++
        } else {
          // If net fee is 0, count as fully paid
          fullyPaidCount++
        }
      }
    }

    const pendingCount = partiallyPaidCount + unpaidCount
    const efficiencyRate = activeStudents.length > 0
      ? Math.round((fullyPaidCount / activeStudents.length) * 100)
      : 100

    return {
      totalActiveStudents: activeStudents.length,
      paidStudentsCount,
      partiallyPaidCount,
      unpaidCount,
      pendingCount,
      efficiencyRate
    }
  },

  /**
   * Generates chronological monthly trend statistics for the last 6 calendar months.
   */
  async getMonthlyTrend(month: string | number, year: number, count: number = 6): Promise<TrendItem[]> {
    let currentIdx: number
    if (typeof month === 'number') {
      currentIdx = month - 1
    } else {
      const index = MONTH_NAMES.findIndex(m => m.toLowerCase() === String(month).toLowerCase())
      if (index !== -1) {
        currentIdx = index
      } else {
        const parsed = parseInt(String(month), 10)
        if (!isNaN(parsed)) {
          currentIdx = parsed - 1
        } else {
          throw new Error(`Invalid start month: ${month}`)
        }
      }
    }

    let currentYear = year
    const trendMonths: { monthName: string; monthIndex: number; year: number }[] = []

    for (let i = 0; i < count; i++) {
      trendMonths.push({
        monthName: MONTH_NAMES[currentIdx],
        monthIndex: currentIdx + 1,
        year: currentYear
      })

      currentIdx--
      if (currentIdx < 0) {
        currentIdx = 11
        currentYear--
      }
    }

    // Chronological order: oldest to newest
    const chronologicalMonths = trendMonths.reverse()

    // Query financial summaries in parallel
    const trendData = await Promise.all(
      chronologicalMonths.map(async (item) => {
        const summary = await this.getMonthlyFinancialSummary(item.monthIndex, item.year)
        return {
          month: item.monthName,
          year: item.year,
          income: summary.total_income,
          expenses: summary.total_salary + summary.total_expenses,
          profit: summary.net_profit
        }
      })
    )

    return trendData
  }
}
