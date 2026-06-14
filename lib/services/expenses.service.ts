import { FinanceService, Expense, CreateExpenseInput, UpdateExpenseInput } from './finance.service'

export type { Expense, CreateExpenseInput, UpdateExpenseInput }

/**
 * Service for the Expenses Module.
 * Delegates to the core FinanceService layer to maintain absolute consistency.
 */
export const ExpensesService = {
  /**
   * Retrieves all expenses.
   */
  async getExpenses(): Promise<Expense[]> {
    return FinanceService.getExpenses()
  },

  /**
   * Retrieves a single expense by id.
   */
  async getExpenseById(id: string): Promise<Expense> {
    return FinanceService.getExpenseById(id)
  },

  /**
   * Creates a new expense.
   */
  async createExpense(expense: CreateExpenseInput): Promise<Expense> {
    return FinanceService.createExpense(expense)
  },

  /**
   * Updates an existing expense record by id.
   */
  async updateExpense(id: string, updates: UpdateExpenseInput): Promise<Expense> {
    return FinanceService.updateExpense(id, updates)
  },

  /**
   * Deletes an expense record by id.
   */
  async deleteExpense(id: string): Promise<boolean> {
    return FinanceService.deleteExpense(id)
  },

  /**
   * Calculates total expenses recorded in the target month/year.
   */
  async getTotalExpenses(month: string | number, year: number): Promise<number> {
    return FinanceService.getTotalExpenses(month, year)
  }
}
