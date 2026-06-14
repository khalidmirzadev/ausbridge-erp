'use client'

import React, { useState, useEffect } from 'react'
import { HRService, Employee, EmployeeSalaryPayment } from '@/lib/services/hr.service'
import styles from './hr.module.css'
import { formatCurrency } from '@/lib/utils/currency'
import { useAuth } from '@/app/providers/AuthProvider'
import { parseRoleString } from '@/lib/utils/permissions'

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const YEARS = [2025, 2026, 2027, 2028]
const DESIGNATIONS = ['Teacher', 'HR', 'Accountant', 'Staff']

export default function HRPage() {
  const { role: currentUserRole, loading: authLoading } = useAuth()
  const loggedInParsed = parseRoleString({ role: currentUserRole })
  const hasAccess = loggedInParsed.roleName === 'Owner' || loggedInParsed.roleName === 'Admin' || loggedInParsed.permissions.hr

  const [activeTab, setActiveTab] = useState<'employees' | 'payroll'>('employees')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Data lists
  const [employees, setEmployees] = useState<Employee[]>([])
  const [statusFilter, setStatusFilter] = useState<'active' | 'inactive' | 'all'>('active')
  const [selectedEmployeePayments, setSelectedEmployeePayments] = useState<EmployeeSalaryPayment[]>([])

  // Employee Form State
  const [employeeForm, setEmployeeForm] = useState({
    fullName: '',
    designation: 'Teacher',
    phone: '',
    salary: '',
    status: 'active'
  })
  const [editMode, setEditMode] = useState(false)
  const [editEmployeeId, setEditEmployeeId] = useState<string | null>(null)

  // Salary Form State
  const [salaryForm, setSalaryForm] = useState({
    employeeId: '',
    month: 'June',
    year: '2026',
    amount: '',
    slipUrl: ''
  })

  // Load Initial Data
  const loadInitialData = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await HRService.getEmployees()
      setEmployees(data)

      // Default month/year setup
      const now = new Date()
      const currentMonthName = MONTHS[now.getMonth()]
      const currentYear = now.getFullYear()
      setSalaryForm(prev => ({
        ...prev,
        month: MONTHS.includes(currentMonthName) ? currentMonthName : 'June',
        year: YEARS.includes(currentYear) ? String(currentYear) : '2026'
      }))
    } catch (err: any) {
      console.error('Failed to load employee records:', err)
      setError(err?.message || 'Failed to retrieve records from database.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (hasAccess) {
      loadInitialData()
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

  // Refetch employees
  const refreshEmployeesList = async () => {
    try {
      const data = await HRService.getEmployees()
      setEmployees(data)
    } catch (err: any) {
      console.error('Failed to reload employees list:', err)
      setError('Staff registry list refresh failed.')
    }
  }

  // Pre-fill amount when employee is selected in Salary Form
  useEffect(() => {
    if (salaryForm.employeeId) {
      const employee = employees.find(e => e.id === salaryForm.employeeId)
      if (employee) {
        setSalaryForm(prev => ({
          ...prev,
          amount: employee.salary ? String(employee.salary) : ''
        }))

        // Fetch salary payment history for selected employee
        HRService.getEmployeeSalaryPayments(employee.id)
          .then(payments => setSelectedEmployeePayments(payments))
          .catch(err => console.error('Failed to retrieve payments history:', err))
      }
    } else {
      setSelectedEmployeePayments([])
    }
  }, [salaryForm.employeeId, employees])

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
            <strong>Access Denied:</strong> You do not have permission to access the HR & Payroll module. Please contact the system owner if you believe this is in error.
          </div>
        </div>
      </div>
    )
  }

  // Handles Employee Profile Create / Update Submit
  const handleEmployeeSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!employeeForm.fullName.trim()) {
      setError('Full Name is a required field.')
      return
    }

    try {
      setError(null)
      const inputData = {
        full_name: employeeForm.fullName,
        designation: employeeForm.designation,
        phone: employeeForm.phone || null,
        salary: employeeForm.salary ? Number(employeeForm.salary) : 0,
        status: employeeForm.status
      }

      if (editMode && editEmployeeId) {
        await HRService.updateEmployee(editEmployeeId, inputData)
        setSuccessMessage('Employee profile updated successfully!')
      } else {
        await HRService.createEmployee(inputData)
        setSuccessMessage('New employee profile registered successfully!')
      }

      // Reset Form
      setEmployeeForm({
        fullName: '',
        designation: 'Teacher',
        phone: '',
        salary: '',
        status: 'active'
      })
      setEditMode(false)
      setEditEmployeeId(null)
      await refreshEmployeesList()
    } catch (err: any) {
      console.error('Error submitting employee form:', err)
      setError(err?.message || 'Failed to save employee profile.')
    }
  }

  // Pre-fill inputs for editing
  const handleStartEdit = (employee: Employee) => {
    setEmployeeForm({
      fullName: employee.full_name || '',
      designation: employee.designation || 'Teacher',
      phone: employee.phone || '',
      salary: employee.salary ? String(employee.salary) : '',
      status: employee.status || 'active'
    })
    setEditMode(true)
    setEditEmployeeId(employee.id)
    setError(null)
  }

  const handleCancelEdit = () => {
    setEmployeeForm({
      fullName: '',
      designation: 'Teacher',
      phone: '',
      salary: '',
      status: 'active'
    })
    setEditMode(false)
    setEditEmployeeId(null)
    setError(null)
  }

  // Handle Deactivate Employee
  const handleDeactivateEmployee = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to deactivate the profile of employee "${name}"?`)) {
      return
    }

    try {
      setError(null)
      await HRService.deactivateEmployee(id)
      setSuccessMessage(`Deactivated employee profile for "${name}".`)
      await refreshEmployeesList()
    } catch (err: any) {
      console.error('Error deactivating employee:', err)
      setError(err?.message || 'Failed to deactivate employee record.')
    }
  }

  // Handle Reactivate Employee
  const handleReactivateEmployee = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to reactivate the profile of employee "${name}"?`)) {
      return
    }

    try {
      setError(null)
      await HRService.updateEmployee(id, { status: 'active' })
      setSuccessMessage(`Reactivated employee profile for "${name}".`)
      await refreshEmployeesList()
    } catch (err: any) {
      console.error('Error reactivating employee:', err)
      setError(err?.message || 'Failed to reactivate employee record.')
    }
  }

  // Handle Salary Payment Submit
  const handleSalarySubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!salaryForm.employeeId) {
      setError('Please select an employee to attribute pay.')
      return
    }
    const selectedEmp = employees.find(e => e.id === salaryForm.employeeId)
    if (selectedEmp?.status === 'inactive') {
      setError('Cannot record salary payment for a deactivated employee.')
      return
    }
    if (!salaryForm.amount || Number(salaryForm.amount) <= 0) {
      setError('Wage payment amount must be a positive number.')
      return
    }

    try {
      setError(null)
      const inputData = {
        employee_id: salaryForm.employeeId,
        month: salaryForm.month,
        year: Number(salaryForm.year),
        amount: Number(salaryForm.amount),
        slip_url: salaryForm.slipUrl || null
      }

      await HRService.recordSalaryPayment(inputData)
      setSuccessMessage('Salary payment transaction logged successfully!')

      // Reset Form
      setSalaryForm(prev => ({
        ...prev,
        amount: '',
        slipUrl: ''
      }))

      // Refresh payment logs list
      const payments = await HRService.getEmployeeSalaryPayments(salaryForm.employeeId)
      setSelectedEmployeePayments(payments)
    } catch (err: any) {
      console.error('Error recording salary payment:', err)
      setError(err?.message || 'Failed to save salary payment.')
    }
  }



  if (loading && employees.length === 0) {
    return (
      <div className={styles.loaderWrapper}>
        <div className={styles.spinner} />
        <span className={styles.loaderText}>Enabling secure HR modules...</span>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      {/* Header Section */}
      <div className={styles.headerSection}>
        <div className={styles.titleContainer}>
          <h1 className={styles.pageTitle}>HR & Payroll Administration</h1>
          <p className={styles.pageSubtitle}>
            Maintain staff records, adjust base salaries, and log payroll cash distributions.
          </p>
        </div>
      </div>

      {/* Tabs Menu Controls */}
      <div className={styles.tabsContainer}>
        <button
          onClick={() => { setActiveTab('employees'); setError(null); }}
          className={`${styles.tabBtn} ${activeTab === 'employees' ? styles.tabBtnActive : ''}`}
        >
          Staff Registry CRUD
        </button>
        <button
          onClick={() => { setActiveTab('payroll'); setError(null); }}
          className={`${styles.tabBtn} ${activeTab === 'payroll' ? styles.tabBtnActive : ''}`}
        >
          Log Wage Payments
        </button>
      </div>

      {/* Action Notification Banners */}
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

      {/* Tab Panel: Staff Registry CRUD */}
      {activeTab === 'employees' && (
        <div className={styles.contentSplit}>
          {/* Add / Edit Form Card */}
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
                    d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                  />
                </svg>
                <span>{editMode ? 'Modify Employee' : 'Register Employee'}</span>
              </h2>
              {editMode && (
                <span className={styles.badgeInactive} style={{ textTransform: 'uppercase' }}>
                  Edit Mode
                </span>
              )}
            </div>

            <form onSubmit={handleEmployeeSubmit} className={styles.form}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Full Name *</label>
                <input
                  type="text"
                  placeholder="e.g. John Smith"
                  value={employeeForm.fullName}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, fullName: e.target.value }))}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Designation *</label>
                <select
                  value={employeeForm.designation}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, designation: e.target.value }))}
                  className={styles.select}
                  required
                >
                  {DESIGNATIONS.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Phone Number</label>
                <input
                  type="tel"
                  placeholder="e.g. 0433222111"
                  value={employeeForm.phone}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, phone: e.target.value }))}
                  className={styles.input}
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Base Salary / Wage (PKR) *</label>
                <input
                  type="number"
                  placeholder="e.g. 5000"
                  value={employeeForm.salary}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, salary: e.target.value }))}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Employee Status</label>
                <select
                  value={employeeForm.status}
                  onChange={(e) => setEmployeeForm(prev => ({ ...prev, status: e.target.value }))}
                  className={styles.select}
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>

              <div className={styles.btnRow}>
                {editMode && (
                  <button type="button" onClick={handleCancelEdit} className={styles.btnSecondary}>
                    Cancel
                  </button>
                )}
                <button type="submit" className={styles.btnPrimary}>
                  {editMode ? 'Update Record' : 'Register Staff'}
                </button>
              </div>
            </form>
          </div>

          {/* Employee List Registry Table */}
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
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                <span>Personnel Roster ({
                  employees.filter(item => {
                    if (statusFilter === 'active') return item.status === 'active'
                    if (statusFilter === 'inactive') return item.status === 'inactive'
                    return true
                  }).length
                })</span>
              </h2>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'active' | 'inactive' | 'all')}
                className={styles.select}
                style={{ width: 'auto', minWidth: '150px', padding: '0.4rem 0.75rem', height: 'auto' }}
              >
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
                <option value="all">All Personnel</option>
              </select>
            </div>

            {employees.length === 0 ? (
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
                    d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
                <h3>No Registered Staff</h3>
                <p>Register a staff profile using the form on the left to begin payroll administration.</p>
              </div>
            ) : (
              <div className={styles.tableContainer}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Staff Info</th>
                      <th>Designation</th>
                      <th>Base salary</th>
                      <th>Contact Number</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {employees
                      .filter((item) => {
                        if (statusFilter === 'active') return item.status === 'active'
                        if (statusFilter === 'inactive') return item.status === 'inactive'
                        return true
                      })
                      .map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div className={styles.staffName}>{item.full_name || 'Unnamed Employee'}</div>
                          <div className={styles.staffMeta}>ID: {item.id.substring(0, 8)}...</div>
                        </td>
                        <td style={{ fontWeight: 600 }}>{item.designation || 'Unassigned'}</td>
                        <td>{formatCurrency(item.salary || 0)}</td>
                        <td>{item.phone || 'N/A'}</td>
                        <td>
                          {item.status === 'active' ? (
                            <span className={styles.badgeActive}>Active</span>
                          ) : (
                            <span className={styles.badgeInactive}>Inactive</span>
                          )}
                        </td>
                        <td>
                          <div className={styles.actionsCell}>
                            <button
                              title="Edit Employee Profile"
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
                            {item.status === 'active' ? (
                              <button
                                title="Deactivate Employee Profile"
                                onClick={() => handleDeactivateEmployee(item.id, item.full_name || 'Unnamed Employee')}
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
                                    d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
                                  />
                                </svg>
                              </button>
                            ) : (
                              <button
                                title="Reactivate Employee Profile"
                                onClick={() => handleReactivateEmployee(item.id, item.full_name || 'Unnamed Employee')}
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
                                    d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                                  />
                                </svg>
                              </button>
                            )}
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
      )}

      {/* Tab Panel: Record Salaries */}
      {activeTab === 'payroll' && (
        <div className={styles.contentSplit}>
          {/* Record Salary Payment Form */}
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
                    d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
                <span>Record Wages Invoice</span>
              </h2>
            </div>

            <form onSubmit={handleSalarySubmit} className={styles.form}>
              <div className={styles.formGroup}>
                <label className={styles.label}>Select Employee *</label>
                <select
                  value={salaryForm.employeeId}
                  onChange={(e) => setSalaryForm(prev => ({ ...prev, employeeId: e.target.value }))}
                  className={styles.select}
                  required
                >
                  <option value="">-- Choose Employee --</option>
                  {[...employees]
                    .sort((a, b) => {
                      if (a.status === 'active' && b.status === 'inactive') return -1
                      if (a.status === 'inactive' && b.status === 'active') return 1
                      return 0
                    })
                    .map(e => (
                      <option key={e.id} value={e.id}>
                        {e.status === 'inactive' ? `[Deactivated] ${e.full_name || 'Unnamed Employee'}` : e.full_name} ({e.designation || 'Unassigned'})
                      </option>
                    ))
                  }
                </select>
                {salaryForm.employeeId && employees.find(e => e.id === salaryForm.employeeId)?.status === 'inactive' && (
                  <div style={{ color: '#f87171', fontSize: '0.8rem', marginTop: '0.25rem', fontWeight: 500 }}>
                    ⚠️ This employee is deactivated. You cannot log new wages for inactive personnel.
                  </div>
                )}
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Payroll Month *</label>
                <select
                  value={salaryForm.month}
                  onChange={(e) => setSalaryForm(prev => ({ ...prev, month: e.target.value }))}
                  className={styles.select}
                  required
                >
                  {MONTHS.map(m => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Payroll Year *</label>
                <select
                  value={salaryForm.year}
                  onChange={(e) => setSalaryForm(prev => ({ ...prev, year: e.target.value }))}
                  className={styles.select}
                  required
                >
                  {YEARS.map(y => (
                    <option key={y} value={String(y)}>{y}</option>
                  ))}
                </select>
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Paid Wage (PKR) *</label>
                <input
                  type="number"
                  placeholder="e.g. 5000"
                  value={salaryForm.amount}
                  onChange={(e) => setSalaryForm(prev => ({ ...prev, amount: e.target.value }))}
                  className={styles.input}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label className={styles.label}>Payslip Document URL (Optional)</label>
                <input
                  type="url"
                  placeholder="e.g. https://receipts.com/payslip-01"
                  value={salaryForm.slipUrl}
                  onChange={(e) => setSalaryForm(prev => ({ ...prev, slipUrl: e.target.value }))}
                  className={styles.input}
                />
              </div>

              <button
                type="submit"
                className={styles.btnPrimary}
                style={{
                  marginTop: '0.5rem',
                  opacity: (salaryForm.employeeId && employees.find(e => e.id === salaryForm.employeeId)?.status === 'inactive') ? 0.5 : 1,
                  cursor: (salaryForm.employeeId && employees.find(e => e.id === salaryForm.employeeId)?.status === 'inactive') ? 'not-allowed' : 'pointer'
                }}
                disabled={!!(salaryForm.employeeId && employees.find(e => e.id === salaryForm.employeeId)?.status === 'inactive')}
              >
                Log Payroll Ledger
              </button>
            </form>
          </div>

          {/* Employee Salary History Table */}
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
                <span>Wage Distribution Ledger</span>
              </h2>
            </div>

            {!salaryForm.employeeId ? (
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
                    d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122"
                  />
                </svg>
                <h3>Select an Employee</h3>
                <p>Choose an active employee from the dropdown menu on the left to see their historical wage payouts records.</p>
              </div>
            ) : selectedEmployeePayments.length === 0 ? (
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
                    d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <h3>No Wage Logs Registered</h3>
                <p>This employee has no salary payout history logged in the database.</p>
              </div>
            ) : (
              <div className={styles.tableContainer}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Transaction ID</th>
                      <th>Payroll Month</th>
                      <th>Year</th>
                      <th>Paid Wage</th>
                      <th>Payslip Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedEmployeePayments.map((p) => (
                      <tr key={p.id}>
                        <td style={{ fontFamily: 'monospace', fontSize: '0.8rem', color: '#64748b' }}>
                          {p.id.substring(0, 8)}...
                        </td>
                        <td style={{ fontWeight: 600 }}>{p.month}</td>
                        <td>{p.year}</td>
                        <td style={{ color: '#10b981', fontWeight: 700 }}>{formatCurrency(p.amount || 0)}</td>
                        <td>
                          {p.slip_url ? (
                            <a
                              href={p.slip_url}
                              target="_blank"
                              rel="noreferrer"
                              style={{ color: '#3b82f6', textDecoration: 'underline', fontWeight: 500 }}
                            >
                              View Payslip
                            </a>
                          ) : (
                            <span style={{ color: '#475569' }}>No reference upload</span>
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
      )}
    </div>
  )
}
