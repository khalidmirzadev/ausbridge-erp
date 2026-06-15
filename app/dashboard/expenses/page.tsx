'use client'

import React, { useState, useEffect } from 'react'
import { ExpensesService, Expense } from '@/lib/services/expenses.service'
import styles from './expenses.module.css'
import { formatCurrency } from '@/lib/utils/currency'
import { useAuth } from '@/app/providers/AuthProvider'
import { parseRoleString } from '@/lib/utils/permissions'

const CATEGORIES = ['Electricity', 'Rent', 'Maintenance', 'Transport', 'Misc']

export default function ExpensesPage() {
  const { role: currentUserRole, loading: authLoading } = useAuth()
  const loggedInParsed = parseRoleString({ role: currentUserRole })
  const hasAccess = loggedInParsed.roleName === 'Owner' || loggedInParsed.roleName === 'Admin' || loggedInParsed.permissions.expenses

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [expenses, setExpenses] = useState<Expense[]>([])

  // Form State
  const [form, setForm] = useState({
    title: '',
    category: 'Electricity',
    amount: '',
    expenseDate: '',
    receiptUrl: ''
  })
  const [editMode, setEditMode] = useState(false)
  const [editExpenseId, setEditExpenseId] = useState<string | null>(null)

  // Default date to today on mount
  useEffect(() => {
    const today = new Date().toISOString().split('T')[0]
    setForm(prev => ({ ...prev, expenseDate: today }))
  }, [])

  // Load Expenses Data
  const loadExpenses = async (isInitial: boolean) => {
    try {
      if (isInitial) {
        setLoading(true)
      }
      setError(null)
      const data = await ExpensesService.getExpenses()
      setExpenses(data)
    } catch (err: any) {
      console.error('Failed to load expenses:', err)
      setError(err?.message || 'Failed to retrieve expenses from the database.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hasAccess) {
      loadExpenses(true)
    }
  }, [hasAccess])

  // Auto-clear success message
  useEffect(() => {
    if (successMessage) {
      const timer = setTimeout(() => {
        setSuccessMessage(null)
      }, 4000)
      return () => clearTimeout(timer)
    }
  }, [successMessage])

  // Refetch expenses list
  const refreshExpensesList = async () => {
    try {
      const data = await ExpensesService.getExpenses()
      setExpenses(data)
    } catch (err: any) {
      console.error('Failed to reload expenses list:', err)
      setError('Expenses catalog refresh failed.')
    }
  }

  // Handle Form Submit (Add / Edit)
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.title.trim()) {
      setError('Title is a required field.')
      return
    }
    if (!form.amount || Number(form.amount) <= 0) {
      setError('Expense amount must be a positive number.')
      return
    }
    if (!form.expenseDate) {
      setError('Please select a date for the expense.')
      return
    }

    try {
      setError(null)
      const inputData = {
        title: form.title,
        category: form.category,
        amount: Number(form.amount),
        expense_date: form.expenseDate,
        receipt_url: form.receiptUrl || null
      }

      if (editMode && editExpenseId) {
        await ExpensesService.updateExpense(editExpenseId, inputData)
        setSuccessMessage('Expense transaction updated successfully!')
      } else {
        await ExpensesService.createExpense(inputData)
        setSuccessMessage('New expense recorded successfully!')
      }

      // Reset Form (keep today's date)
      setForm({
        title: '',
        category: 'Electricity',
        amount: '',
        expenseDate: new Date().toISOString().split('T')[0],
        receiptUrl: ''
      })
      setEditMode(false)
      setEditExpenseId(null)
      await refreshExpensesList()
    } catch (err: any) {
      console.error('Error submitting expense form:', err)
      setError(err?.message || 'Failed to save expense record.')
    }
  }

  // Edit Expense Triggers
  const handleStartEdit = (expense: Expense) => {
    setForm({
      title: expense.title || '',
      category: expense.category || 'Electricity',
      amount: expense.amount ? String(expense.amount) : '',
      expenseDate: expense.expense_date || new Date().toISOString().split('T')[0],
      receiptUrl: expense.receipt_url || ''
    })
    setEditMode(true)
    setEditExpenseId(expense.id)
    setError(null)
  }

  const handleCancelEdit = () => {
    setForm({
      title: '',
      category: 'Electricity',
      amount: '',
      expenseDate: new Date().toISOString().split('T')[0],
      receiptUrl: ''
    })
    setEditMode(false)
    setEditExpenseId(null)
    setError(null)
  }

  // Delete Expense Trigger
  const handleDelete = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to permanently delete the expense record for "${title}"?`)) {
      return
    }

    try {
      setError(null)
      await ExpensesService.deleteExpense(id)
      setSuccessMessage(`Deleted expense record for "${title}".`)
      await refreshExpensesList()
    } catch (err: any) {
      console.error('Error deleting expense:', err)
      setError(err?.message || 'Failed to delete expense record.')
    }
  }



  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return 'N/A'
    try {
      return new Intl.DateTimeFormat('en-AU', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }).format(new Date(dateStr))
    } catch (e) {
      return dateStr
    }
  }

  if (authLoading) {
    return (
      <div className={styles.loaderWrapper}>
        <div className={styles.spinner} />
        <span className={styles.loaderText}>Checking authorization...</span>
      </div>
    )
  }

  if (!hasAccess) {
    return (
      <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center', minHeight: '350px' }}>
        <div className={styles.errorBanner} style={{ maxWidth: '450px', width: '100%', marginBottom: 0 }}>
          <svg
            className={styles.errorIcon}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
          <div className={styles.errorText}>
            <strong>Access Denied:</strong> You do not have permission to access the Expenses module. Please contact the system owner if you believe this is in error.
          </div>
        </div>
      </div>
    )
  }

  if (loading && expenses.length === 0) {
    return (
      <div className={styles.loaderWrapper}>
        <div className={styles.spinner} />
        <span className={styles.loaderText}>Loading general operational expenses registry...</span>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      {/* Top Title Section */}
      <div className={styles.headerSection}>
        <div className={styles.titleContainer}>
          <h1 className={styles.pageTitle}>Expenses Administration</h1>
          <p className={styles.pageSubtitle}>
            Log operational costs, upload invoice receipts, and audit general school overheads.
          </p>
        </div>
      </div>

      {/* Success Notification Banners */}
      {successMessage && (
        <div className={styles.successBanner}>
          <svg
            className={styles.successIcon}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className={styles.errorBanner}>
          <svg
            className={styles.errorIcon}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
          <div className={styles.errorText}>{error}</div>
        </div>
      )}

      {/* Split layout (Form Left, List Right) */}
      <div className={styles.contentSplit}>
        {/* Record / Edit Form Card */}
        <div className={styles.sectionCard}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <svg
                className={styles.sectionIcon}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                />
              </svg>
              <span>{editMode ? 'Modify Expense' : 'Log Expense'}</span>
            </h2>
            {editMode && (
              <span className={styles.badgeCategory} style={{ textTransform: 'uppercase', fontSize: '0.65rem' }}>
                Edit Mode
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.formGroup}>
              <label className={styles.label}>Expense Title *</label>
              <input
                type="text"
                placeholder="e.g. Utility Bills June"
                value={form.title}
                onChange={(e) => setForm(prev => ({ ...prev, title: e.target.value }))}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm(prev => ({ ...prev, category: e.target.value }))}
                className={styles.select}
                required
              >
                {CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Paid Amount (PKR) *</label>
              <input
                type="number"
                placeholder="e.g. 450"
                value={form.amount}
                onChange={(e) => setForm(prev => ({ ...prev, amount: e.target.value }))}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Transaction Date *</label>
              <input
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm(prev => ({ ...prev, expenseDate: e.target.value }))}
                className={styles.input}
                required
              />
            </div>

            <div className={styles.formGroup}>
              <label className={styles.label}>Receipt Document URL (Optional)</label>
              <input
                type="url"
                placeholder="e.g. https://receipts.com/bill-01"
                value={form.receiptUrl}
                onChange={(e) => setForm(prev => ({ ...prev, receiptUrl: e.target.value }))}
                className={styles.input}
              />
            </div>

            <div className={styles.btnRow}>
              {editMode && (
                <button type="button" onClick={handleCancelEdit} className={styles.btnSecondary}>
                  Cancel
                </button>
              )}
              <button type="submit" className={styles.btnPrimary}>
                {editMode ? 'Update Expense' : 'Log Expense'}
              </button>
            </div>
          </form>
        </div>

        {/* Expenses List Table Card */}
        <div className={styles.sectionCard} style={{ flexGrow: 1 }}>
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>
              <svg
                className={styles.sectionIcon}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"
                />
              </svg>
              <span>Operational Overheads Registry ({expenses.length})</span>
            </h2>
          </div>

          {expenses.length === 0 ? (
            <div className={styles.emptyState}>
              <svg
                className={styles.emptyIcon}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20 12H4"
                />
              </svg>
              <h3>No Expenses Recorded</h3>
              <p>Log a new overhead invoice using the form on the left to initialize the ledger.</p>
            </div>
          ) : (
            <div className={styles.tableContainer}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Overhead Title</th>
                    <th>Category</th>
                    <th>Date Paid</th>
                    <th>Amount</th>
                    <th>Receipt Ref</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className={styles.expenseTitleText}>{item.title || 'Unnamed Overhead'}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          ID: {item.id.substring(0, 8)}...
                        </div>
                      </td>
                      <td>
                        <span className={styles.expenseCategory}>{item.category || 'Misc'}</span>
                      </td>
                      <td>{formatDate(item.expense_date)}</td>
                      <td style={{ color: '#f87171', fontWeight: 700 }}>
                        {formatCurrency(item.amount || 0)}
                      </td>
                      <td>
                        {item.receipt_url ? (
                          <a
                            href={item.receipt_url}
                            target="_blank"
                            rel="noreferrer"
                            style={{ color: '#3b82f6', textDecoration: 'underline', fontWeight: 500 }}
                          >
                            View Receipt
                          </a>
                        ) : (
                          <span style={{ color: '#475569' }}>No reference</span>
                        )}
                      </td>
                      <td>
                        <div className={styles.actionsCell}>
                          <button
                            title="Edit Expense Record"
                            onClick={() => handleStartEdit(item)}
                            className={`${styles.actionIconBtn} ${styles.actionEdit}`}
                          >
                            <svg
                              className={styles.tableIcon}
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                            </svg>
                          </button>
                          <button
                            title="Delete Expense Record"
                            onClick={() => handleDelete(item.id, item.title || 'Unnamed Overhead')}
                            className={`${styles.actionIconBtn} ${styles.actionDelete}`}
                          >
                            <svg
                              className={styles.tableIcon}
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
