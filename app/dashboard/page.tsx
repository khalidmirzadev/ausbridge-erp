'use client'

import React, { useState, useEffect } from 'react'
import { useAuth } from '@/app/providers/AuthProvider'
import { AcademicService } from '@/lib/services/academic.service'
import { HRService } from '@/lib/services/hr.service'
import { FinanceDashboardService, MonthlyBreakdownSummary } from '@/lib/services/finance-dashboard.service'
import styles from './dashboard.module.css'
import { formatCurrency } from '@/lib/utils/currency'
import { parseRoleString } from '@/lib/utils/permissions'

interface OwnerStats {
  totalFeesCollected: number
  totalSalaryPaid: number
  totalExpenses: number
  netProfit: number
  totalStudents: number
  totalEmployees: number
  activeStudents: number
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

export default function DashboardPage() {
  const { user, role, loading: authLoading } = useAuth()
  const userEmail = user?.email || 'Administrator'

  const loggedInParsed = parseRoleString({ role })
  const hasAccess = loggedInParsed.roleName === 'Owner' || loggedInParsed.roleName === 'Admin'

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  
  const [stats, setStats] = useState<OwnerStats>({
    totalFeesCollected: 0,
    totalSalaryPaid: 0,
    totalExpenses: 0,
    netProfit: 0,
    totalStudents: 0,
    totalEmployees: 0,
    activeStudents: 0
  })

  const [monthlyBreakdown, setMonthlyBreakdown] = useState<MonthlyBreakdownSummary>({
    fees: 0,
    salaries: 0,
    expenses: 0,
    profit: 0
  })

  const [reportingMonth, setReportingMonth] = useState('June')
  const [reportingYear, setReportingYear] = useState(2026)

  const loadDashboardData = async () => {
    try {
      setLoading(true)
      setError(null)

      // Determine reporting month dynamically
      const now = new Date()
      const currentMonthName = MONTH_NAMES[now.getMonth()]
      const currentYear = now.getFullYear()
      setReportingMonth(currentMonthName)
      setReportingYear(currentYear)

      // Fetch all required data concurrently
      const [
        feesAllTime,
        salariesAllTime,
        expensesAllTime,
        profitAllTime,
        allStudents,
        allEmployees,
        breakdown
      ] = await Promise.all([
        FinanceDashboardService.getTotalFeesCollectedAllTime(),
        FinanceDashboardService.getTotalSalaryPaidAllTime(),
        FinanceDashboardService.getTotalExpensesAllTime(),
        FinanceDashboardService.getNetProfitAllTime(),
        AcademicService.getStudents(),
        HRService.getEmployees(),
        FinanceDashboardService.getMonthlyBreakdown(currentMonthName, currentYear)
      ])

      const totalStudentsCount = allStudents.filter(s => s.status === 'active').length
      const activeStudentsCount = allStudents.filter(s => s.status === 'active').length
      const totalEmployeesCount = allEmployees.filter(e => e.status === 'active').length

      setStats({
        totalFeesCollected: feesAllTime,
        totalSalaryPaid: salariesAllTime,
        totalExpenses: expensesAllTime,
        netProfit: profitAllTime,
        totalStudents: totalStudentsCount,
        totalEmployees: totalEmployeesCount,
        activeStudents: activeStudentsCount
      })

      setMonthlyBreakdown(breakdown)
    } catch (err: any) {
      console.error('Failed to load owner dashboard stats:', err)
      setError(err?.message || 'Failed to aggregate system KPIs.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hasAccess) {
      loadDashboardData()
    }
  }, [hasAccess])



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
      <div className={styles.container} style={{ alignItems: 'center', justifyContent: 'center', minHeight: '350px', padding: '2rem' }}>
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
            <strong>Access Denied:</strong> You do not have permission to access the Overview dashboard. Please contact the system owner if you believe this is in error.
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className={styles.loaderWrapper}>
        <div className={styles.spinner} />
        <span className={styles.loaderText}>Consolidating ERP registers and ledger sheets...</span>
      </div>
    )
  }

  return (
    <>
      {/* Welcome Banner */}
      <div className={styles.welcomeCard}>
        <h2 className={styles.welcomeTitle}>Welcome back, {userEmail}!</h2>
        <p className={styles.welcomeDesc}>
          This consolidated Owner Dashboard displays unified operational and financial KPIs across all active ERP modules.
        </p>
      </div>

      {/* Error Alert Banner */}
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
            <strong>Aggregation Sync Warning:</strong> {error}. Local caches are displaying the last verified state.
          </div>
        </div>
      )}

      {/* Main Owner Layout Row */}
      <div className={styles.ownerRow}>
        <div>
          {/* Section: Financial KPIs */}
          <h2 className={styles.kpiHeader}>
            <svg
              className={styles.kpiIcon}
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
            <span>Financial KPIs (All-Time Ledger)</span>
          </h2>

          <div className={styles.statsGrid}>
            {/* Total Fees */}
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span>Total Income (Fees)</span>
                <svg
                  className={styles.statIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                  />
                </svg>
              </div>
              <div className={styles.statVal} style={{ color: '#10b981' }}>
                {formatCurrency(stats.totalFeesCollected)}
              </div>
              <span className={styles.statSubtext}>Collected tuition payments</span>
            </div>

            {/* Total Wages */}
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span>Salary Costs</span>
                <svg
                  className={styles.statIcon}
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
              <div className={styles.statVal} style={{ color: '#f59e0b' }}>
                {formatCurrency(stats.totalSalaryPaid)}
              </div>
              <span className={styles.statSubtext}>Disbursed staff salaries</span>
            </div>

            {/* Total Expenses */}
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span>Total Expenses</span>
                <svg
                  className={styles.statIcon}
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
              <div className={styles.statVal} style={{ color: '#ef4444' }}>
                {formatCurrency(stats.totalExpenses)}
              </div>
              <span className={styles.statSubtext}>Operational bills & audits</span>
            </div>

            {/* Net Profit */}
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span>Net Profit</span>
                <svg
                  className={styles.statIcon}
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
              <div
                className={styles.statVal}
                style={{ color: stats.netProfit >= 0 ? '#10b981' : '#f87171' }}
              >
                {formatCurrency(stats.netProfit)}
              </div>
              <span className={styles.statSubtext}>Overall net performance</span>
            </div>
          </div>

          {/* Section: Operational KPIs */}
          <h2 className={styles.kpiHeader} style={{ marginTop: '2.5rem' }}>
            <svg
              className={styles.kpiIcon}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
              />
            </svg>
            <span>Operational KPIs</span>
          </h2>

          <div className={styles.statsGrid}>
            {/* Total Students */}
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span>Enrolled Students</span>
                <svg
                  className={styles.statIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 14l9-5-9-5-9 5 9 5z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"
                  />
                </svg>
              </div>
              <div className={styles.statVal}>{stats.totalStudents}</div>
              <span className={styles.statSubtext}>Total scholar headcount</span>
            </div>

            {/* Active Students */}
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span>Active Students</span>
                <svg
                  className={styles.statIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <div className={styles.statVal} style={{ color: '#10b981' }}>
                {stats.activeStudents}
              </div>
              <span className={styles.statSubtext}>Currently attending lectures</span>
            </div>

            {/* Total Staff */}
            <div className={styles.statCard}>
              <div className={styles.statHeader}>
                <span>Employees Registry</span>
                <svg
                  className={styles.statIcon}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              </div>
              <div className={styles.statVal}>{stats.totalEmployees}</div>
              <span className={styles.statSubtext}>Staff & faculty members</span>
            </div>
          </div>
        </div>

        {/* Section: Monthly Breakdown Structured Data */}
        <div className={styles.breakdownCard}>
          <div className={styles.breakdownHeader}>
            <h3 className={styles.breakdownTitle}>
              Cash Flow ({reportingMonth} {reportingYear})
            </h3>
            <span className={styles.badge} style={{ textTransform: 'uppercase', fontSize: '0.65rem' }}>
              Breakdown Data
            </span>
          </div>

          {/* Income vs Expenses structured breakdown list */}
          <div className={styles.breakdownItem}>
            <div className={styles.breakdownLabel}>
              <span>Monthly Income (Tuition Fees)</span>
              <span style={{ color: '#10b981', fontWeight: 700 }}>
                {formatCurrency(monthlyBreakdown.fees)}
              </span>
            </div>
            <div className={styles.breakdownProgressBg}>
              <div
                className={styles.breakdownProgressFill}
                style={{
                  width: monthlyBreakdown.fees > 0 ? '100%' : '0%',
                  backgroundColor: '#10b981'
                }}
              />
            </div>
          </div>

          <div className={styles.breakdownItem}>
            <div className={styles.breakdownLabel}>
              <span>Monthly Salaries Cost</span>
              <span style={{ color: '#f59e0b', fontWeight: 700 }}>
                {formatCurrency(monthlyBreakdown.salaries)}
              </span>
            </div>
            <div className={styles.breakdownProgressBg}>
              <div
                className={styles.breakdownProgressFill}
                style={{
                  width: `${getPercentageOfIncome(monthlyBreakdown.salaries, monthlyBreakdown.fees)}%`,
                  backgroundColor: '#f59e0b'
                }}
              />
            </div>
          </div>

          <div className={styles.breakdownItem}>
            <div className={styles.breakdownLabel}>
              <span>Monthly General Expenses</span>
              <span style={{ color: '#ef4444', fontWeight: 700 }}>
                {formatCurrency(monthlyBreakdown.expenses)}
              </span>
            </div>
            <div className={styles.breakdownProgressBg}>
              <div
                className={styles.breakdownProgressFill}
                style={{
                  width: `${getPercentageOfIncome(monthlyBreakdown.expenses, monthlyBreakdown.fees)}%`,
                  backgroundColor: '#ef4444'
                }}
              />
            </div>
          </div>

          <div className={styles.breakdownItem} style={{ borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '1rem', marginTop: '0.5rem' }}>
            <div className={styles.breakdownLabel}>
              <span>Net Month Margin</span>
              <span
                style={{
                  color: monthlyBreakdown.profit >= 0 ? '#10b981' : '#f87171',
                  fontWeight: 800,
                  fontSize: '1.1rem'
                }}
              >
                {formatCurrency(monthlyBreakdown.profit)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
