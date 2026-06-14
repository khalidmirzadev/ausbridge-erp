'use client'

import React, { useState, useEffect } from 'react'
import { FinanceDashboardService, MonthlyBreakdownSummary, PendingFeesSummary } from '@/lib/services/finance-dashboard.service'
import styles from './finance.module.css'
import { formatCurrency } from '@/lib/utils/currency'
import { useAuth } from '@/app/providers/AuthProvider'
import { parseRoleString } from '@/lib/utils/permissions'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const YEARS = [2025, 2026, 2027, 2028]

interface AllTimeStats {
  allTimeFees: number
  allTimeSalaries: number
  allTimeExpenses: number
  allTimeProfit: number
}

export default function FinancePage() {
  const { role: currentUserRole, loading: authLoading } = useAuth()
  const loggedInParsed = parseRoleString({ role: currentUserRole })
  const hasAccess = loggedInParsed.roleName === 'Owner' || loggedInParsed.roleName === 'Admin' || loggedInParsed.permissions.finance

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Current system date defaults (June 2026 based on mock context)
  const [selectedMonth, setSelectedMonth] = useState('June')
  const [selectedYear, setSelectedYear] = useState(2026)

  const [allTimeStats, setAllTimeStats] = useState<AllTimeStats>({
    allTimeFees: 0,
    allTimeSalaries: 0,
    allTimeExpenses: 0,
    allTimeProfit: 0
  })

  const [monthlyBreakdown, setMonthlyBreakdown] = useState<MonthlyBreakdownSummary>({
    fees: 0,
    salaries: 0,
    expenses: 0,
    profit: 0
  })

  const [pendingSummary, setPendingSummary] = useState<PendingFeesSummary>({
    totalPendingAmount: 0,
    pendingStudents: []
  })

  // Set default values based on system date on mount
  useEffect(() => {
    try {
      const now = new Date()
      const currentMonthName = MONTHS[now.getMonth()]
      const currentYear = now.getFullYear()
      
      if (MONTHS.includes(currentMonthName)) {
        setSelectedMonth(currentMonthName)
      }
      if (YEARS.includes(currentYear)) {
        setSelectedYear(currentYear)
      }
    } catch (e) {
      // Fallback silently to June 2026
    }
  }, [])

  const loadData = async (month: string, year: number, isInitial: boolean) => {
    try {
      if (isInitial) {
        setLoading(true)
      }
      setError(null)

      const [
        feesAllTime,
        salariesAllTime,
        expensesAllTime,
        profitAllTime,
        breakdown,
        pending
      ] = await Promise.all([
        FinanceDashboardService.getTotalFeesCollectedAllTime(),
        FinanceDashboardService.getTotalSalaryPaidAllTime(),
        FinanceDashboardService.getTotalExpensesAllTime(),
        FinanceDashboardService.getNetProfitAllTime(),
        FinanceDashboardService.getMonthlyBreakdown(month, year),
        FinanceDashboardService.getPendingFees(month, year)
      ])

      setAllTimeStats({
        allTimeFees: feesAllTime,
        allTimeSalaries: salariesAllTime,
        allTimeExpenses: expensesAllTime,
        allTimeProfit: profitAllTime
      })
      setMonthlyBreakdown(breakdown)
      setPendingSummary(pending)
    } catch (err: any) {
      console.error('Failed to load finance data:', err)
      setError(err?.message || 'Failed to fetch financial data from the backend.')
      // Graceful fallback to zeros (Ensures page is NOT blank)
    } finally {
      setLoading(false)
    }
  }

  // Load data initially and when selectors change
  useEffect(() => {
    if (hasAccess) {
      loadData(selectedMonth, selectedYear, true)
    }
  }, [selectedMonth, selectedYear, hasAccess])



  // Calculate percentage of monthly income spent on various divisions
  const getPercentageOfIncome = (val: number, income: number) => {
    if (income <= 0) return 0
    return Math.min(100, Math.round((val / income) * 100))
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
            <strong>Access Denied:</strong> You do not have permission to access the Finances module. Please contact the system owner if you believe this is in error.
          </div>
        </div>
      </div>
    )
  }

  // Show page loader on first load (when we don't even have default data structures)
  if (loading && allTimeStats.allTimeFees === 0 && monthlyBreakdown.fees === 0) {
    return (
      <div className={styles.loaderWrapper}>
        <div className={styles.spinner} />
        <span className={styles.loaderText}>Retrieving school ledger balances...</span>
      </div>
    )
  }

  const profitMarginPercent = monthlyBreakdown.fees > 0 
    ? Math.round((monthlyBreakdown.profit / monthlyBreakdown.fees) * 100)
    : 0

  return (
    <div className={styles.container}>
      {/* Top Header Section */}
      <div className={styles.headerSection}>
        <div className={styles.titleContainer}>
          <h1 className={styles.pageTitle}>Financial Analytics & Audits</h1>
          <p className={styles.pageSubtitle}>
            Overview of student fee collections, payroll salaries, operational overheads, and net performance.
          </p>
        </div>

        {/* Dynamic Month/Year Dropdown Controls */}
        <div className={styles.controls}>
          <div className={styles.selectWrapper}>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className={styles.select}
            >
              {MONTHS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <svg
              className={styles.selectIcon}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>

          <div className={styles.selectWrapper}>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className={styles.select}
            >
              {YEARS.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <svg
              className={styles.selectIcon}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </div>
        </div>
      </div>

      {/* Error State Banner */}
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
          <div className={styles.errorText}>
            <strong>Database Sync warning:</strong> {error}. Local caches are displaying the last verified state.
          </div>
        </div>
      )}

      {/* All-Time Balance Sheet Cards Grid */}
      <div className={styles.grid}>
        {/* Total Income */}
        <div className={`${styles.card} ${styles.incomeCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardLabel}>Total Income (Fees)</span>
            <div className={`${styles.iconWrapper} ${styles.incomeIcon}`}>
              <svg
                className={styles.cardIcon}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            </div>
          </div>
          <div className={styles.cardValue}>{formatCurrency(allTimeStats.allTimeFees)}</div>
          <span className={styles.cardSubtext}>Total fees collected (all-time)</span>
        </div>

        {/* Salary Costs */}
        <div className={`${styles.card} ${styles.salaryCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardLabel}>Salary Costs</span>
            <div className={`${styles.iconWrapper} ${styles.salaryIcon}`}>
              <svg
                className={styles.cardIcon}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
            </div>
          </div>
          <div className={styles.cardValue}>{formatCurrency(allTimeStats.allTimeSalaries)}</div>
          <span className={styles.cardSubtext}>Staff payroll paid (all-time)</span>
        </div>

        {/* Total Expenses */}
        <div className={`${styles.card} ${styles.expenseCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardLabel}>Total Expenses</span>
            <div className={`${styles.iconWrapper} ${styles.expenseIcon}`}>
              <svg
                className={styles.cardIcon}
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
            </div>
          </div>
          <div className={styles.cardValue}>{formatCurrency(allTimeStats.allTimeExpenses)}</div>
          <span className={styles.cardSubtext}>Operational overheads (all-time)</span>
        </div>

        {/* Net Profit */}
        <div className={`${styles.card} ${styles.profitCard}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardLabel}>Net Profit</span>
            <div className={`${styles.iconWrapper} ${styles.profitIcon}`}>
              <svg
                className={styles.cardIcon}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                />
              </svg>
            </div>
          </div>
          <div className={`${styles.cardValue} ${allTimeStats.allTimeProfit >= 0 ? styles.textPositive : styles.textNegative}`}>
            {formatCurrency(allTimeStats.allTimeProfit)}
          </div>
          <span className={styles.cardSubtext}>Net margin (all-time)</span>
        </div>
      </div>

      {/* Row containing Monthly Breakdown and Outstanding Invoices */}
      <div className={styles.row}>
        {/* Monthly Breakdown Card */}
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
                  d="M11 3.055A9.003 9.003 0 1020.945 13H11V3.055z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z"
                />
              </svg>
              <span>{selectedMonth} Breakdown</span>
            </h2>
            <span className={styles.sectionBadge}>{selectedYear}</span>
          </div>

          <div className={styles.breakdownList}>
            {/* Fees Collected */}
            <div className={styles.breakdownItem}>
              <div className={styles.breakdownInfo}>
                <span className={styles.breakdownLabel}>Monthly Income (Fees)</span>
                <span className={styles.breakdownVal}>{formatCurrency(monthlyBreakdown.fees)}</span>
              </div>
              <div className={styles.progressBarBg}>
                <div
                  className={`${styles.progressBarFill} ${styles.progressFees}`}
                  style={{ width: monthlyBreakdown.fees > 0 ? '100%' : '0%' }}
                />
              </div>
            </div>

            {/* Salaries Paid */}
            <div className={styles.breakdownItem}>
              <div className={styles.breakdownInfo}>
                <span className={styles.breakdownLabel}>Payroll Payouts</span>
                <span className={styles.breakdownVal}>{formatCurrency(monthlyBreakdown.salaries)}</span>
              </div>
              <div className={styles.progressBarBg}>
                <div
                  className={`${styles.progressBarFill} ${styles.progressSalaries}`}
                  style={{ width: `${getPercentageOfIncome(monthlyBreakdown.salaries, monthlyBreakdown.fees)}%` }}
                />
              </div>
            </div>

            {/* Operational Expenses */}
            <div className={styles.breakdownItem}>
              <div className={styles.breakdownInfo}>
                <span className={styles.breakdownLabel}>General Expenses</span>
                <span className={styles.breakdownVal}>{formatCurrency(monthlyBreakdown.expenses)}</span>
              </div>
              <div className={styles.progressBarBg}>
                <div
                  className={`${styles.progressBarFill} ${styles.progressExpenses}`}
                  style={{ width: `${getPercentageOfIncome(monthlyBreakdown.expenses, monthlyBreakdown.fees)}%` }}
                />
              </div>
            </div>

            {/* Profit Margin Summary Container */}
            <div className={styles.profitSummary}>
              <span className={styles.profitSummaryLabel}>Net Profit Margin</span>
              <div className={`${styles.profitSummaryValue} ${monthlyBreakdown.profit >= 0 ? styles.textPositive : styles.textNegative}`}>
                {formatCurrency(monthlyBreakdown.profit)}
              </div>
              <span className={styles.profitSummaryPercent}>
                {monthlyBreakdown.fees > 0
                  ? `${profitMarginPercent}% of income converted to profit`
                  : 'No transactions recorded'
                }
              </span>
            </div>
          </div>
        </div>

        {/* Outstanding Invoices (Pending Fees) */}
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
                  d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              <span>Outstanding Invoices</span>
            </h2>
            <span className={styles.sectionBadge} style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.2)' }}>
              Deficit: {formatCurrency(pendingSummary.totalPendingAmount)}
            </span>
          </div>

          {pendingSummary.pendingStudents.length === 0 ? (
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
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <h3>Ledger Balanced</h3>
              <p>All active students have fully settled their fee dues for {selectedMonth} {selectedYear}.</p>
            </div>
          ) : (
            <div className={styles.tableContainer}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Student Info</th>
                    <th>Net Fee</th>
                    <th>Paid</th>
                    <th>Remaining Dues</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingSummary.pendingStudents.map((item) => (
                    <tr key={item.studentId}>
                      <td>
                        <div className={styles.studentName}>{item.fullName || 'Unnamed Student'}</div>
                        <div className={styles.admNo}>Adm: {item.admissionNo || 'N/A'}</div>
                      </td>
                      <td>{formatCurrency(item.netFee)}</td>
                      <td>{formatCurrency(item.amountPaid)}</td>
                      <td style={{ color: '#f87171', fontWeight: 700 }}>{formatCurrency(item.pendingAmount)}</td>
                      <td>
                        {item.amountPaid > 0 ? (
                          <span className={styles.badgePartial}>Partial</span>
                        ) : (
                          <span className={styles.badgeUnpaid}>Unpaid</span>
                        )}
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
